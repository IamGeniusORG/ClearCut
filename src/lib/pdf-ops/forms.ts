import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
} from "pdf-lib";

export interface PdfFormFieldInfo {
  name: string;
  type: "text" | "checkbox" | "dropdown" | "radio" | "options" | "other";
  value: string | boolean | string[];
  options?: string[];
  readOnly: boolean;
}

export interface NewPdfFormFieldSpec {
  id: string;
  name: string;
  type: "text" | "checkbox";
  pageNumber: number; // 1-based
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  defaultValue?: string;
}

export async function inspectPdfFormFields(
  bytes: Uint8Array
): Promise<PdfFormFieldInfo[]> {
  const doc = await PDFDocument.load(bytes);
  const form = doc.getForm();
  const fields = form.getFields();

  return fields.map((field) => {
    const name = field.getName();
    const readOnly = field.isReadOnly();
    if (field instanceof PDFTextField) {
      return { name, type: "text", value: field.getText() ?? "", readOnly };
    }
    if (field instanceof PDFCheckBox) {
      return { name, type: "checkbox", value: field.isChecked(), readOnly };
    }
    if (field instanceof PDFDropdown) {
      return {
        name,
        type: "dropdown",
        value: field.getSelected(),
        options: field.getOptions(),
        readOnly,
      };
    }
    if (field instanceof PDFRadioGroup) {
      return {
        name,
        type: "radio",
        value: field.getSelected() ?? "",
        options: field.getOptions(),
        readOnly,
      };
    }
    if (field instanceof PDFOptionList) {
      return {
        name,
        type: "options",
        value: field.getSelected(),
        options: field.getOptions(),
        readOnly,
      };
    }
    return { name, type: "other", value: "", readOnly };
  });
}

export async function fillAndAddPdfFormFields(
  sourceBytes: Uint8Array,
  values: Record<string, string | boolean>,
  newFields: NewPdfFormFieldSpec[],
  flatten: boolean
): Promise<{ bytes: Uint8Array; fieldCount: number }> {
  const doc = await PDFDocument.load(sourceBytes);
  const form = doc.getForm();
  const pages = doc.getPages();

  // Update existing fields
  for (const field of form.getFields()) {
    const name = field.getName();
    if (!(name in values)) continue;
    const val = values[name];
    if (field instanceof PDFTextField && typeof val === "string") {
      field.setText(val);
    } else if (field instanceof PDFCheckBox && typeof val === "boolean") {
      if (val) field.check();
      else field.uncheck();
    } else if (field instanceof PDFDropdown && typeof val === "string" && val) {
      field.select(val);
    } else if (field instanceof PDFRadioGroup && typeof val === "string" && val) {
      field.select(val);
    }
  }

  // Add new fillable fields
  for (const spec of newFields) {
    const page = pages[spec.pageNumber - 1];
    if (!page) continue;
    const { width, height } = page.getSize();
    const x = width * spec.xPct;
    const w = Math.max(16, width * spec.widthPct);
    const h = Math.max(16, height * spec.heightPct);
    const y = height - height * spec.yPct - h;
    const safeName = spec.name.trim() || `field_${spec.id.slice(0, 6)}`;

    if (spec.type === "checkbox") {
      const cb = form.createCheckBox(safeName);
      cb.addToPage(page, { x, y, width: h, height: h });
    } else {
      const tf = form.createTextField(safeName);
      if (spec.defaultValue) tf.setText(spec.defaultValue);
      tf.addToPage(page, { x, y, width: w, height: h });
    }
  }

  if (flatten) {
    form.flatten();
  }

  const bytes = await doc.save();
  return { bytes, fieldCount: form.getFields().length };
}
