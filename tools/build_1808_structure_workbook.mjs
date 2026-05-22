import fs from "node:fs/promises";
import path from "node:path";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const workspace = "C:/Users/chris/Documents/New project";
const inputPath = path.join(workspace, "tools/mil_std_1808_structure.json");
const outputDir = path.join(workspace, "outputs/mil_std_1808");
const outputPath = path.join(outputDir, "MIL-STD-1808C_Structure.xlsx");

const data = JSON.parse(await fs.readFile(inputPath, "utf8"));

const rows = data.system_rows;
const systems = rows.filter((r) => r.level === "System");
const subsystems = rows.filter((r) => r.level === "Subsystem");
const assignedSystems = systems.filter((r) => !/UNASSIGNED/i.test(r.title));

const workbook = Workbook.create();
const summary = workbook.worksheets.add("Summary");
const structure = workbook.worksheets.add("System Structure");
const elements = workbook.worksheets.add("SSSN Elements");
const outline = workbook.worksheets.add("Document Outline");
const notes = workbook.worksheets.add("Source Notes");

for (const sheet of [summary, structure, elements, outline, notes]) {
  sheet.showGridLines = false;
}

function styleTitle(sheet, range, title, subtitle = "") {
  sheet.getRange(range).merge();
  sheet.getRange(range).values = [[title]];
  sheet.getRange(range).format = {
    fill: "#1F4E78",
    font: { bold: true, color: "#FFFFFF", size: 16 },
    verticalAlignment: "Center",
  };
  if (subtitle) {
    const sub = sheet.getRange("A2:H2");
    sub.merge();
    sub.values = [[subtitle]];
    sub.format = {
      fill: "#D9EAF7",
      font: { italic: true, color: "#17365D" },
      wrapText: true,
    };
  }
}

function styleHeader(range) {
  range.format = {
    fill: "#305496",
    font: { bold: true, color: "#FFFFFF" },
    wrapText: true,
    horizontalAlignment: "Center",
    verticalAlignment: "Center",
  };
}

function addTableIfPossible(sheet, range, name) {
  try {
    const table = sheet.tables.add(range, true, name);
    table.style = "TableStyleMedium2";
    table.showFilterButton = true;
    return table;
  } catch {
    return null;
  }
}

styleTitle(
  summary,
  "A1:H1",
  "MIL-STD-1808C Structure Extract",
  "Main elements parsed from the official MIL-STD-1808C w/Change 3 PDF downloaded from ASSIST QuickSearch."
);

summary.getRange("A4:B11").values = [
  ["Document", data.metadata.document],
  ["Title", data.metadata.title],
  ["Document date", data.metadata.document_date],
  ["Supersedes", data.metadata.supersedes],
  ["Source PDF", data.metadata.source_pdf],
  ["PDF pages", data.metadata.pdf_pages],
  ["Extracted structure rows", rows.length],
  ["System-level rows", systems.length],
];
summary.getRange("D4:E8").values = [
  ["Assigned system rows", assignedSystems.length],
  ["Subsystem/range rows", subsystems.length],
  ["First structure page", Math.min(...rows.map((r) => r.pdf_page))],
  ["Last structure page", Math.max(...rows.map((r) => r.pdf_page))],
  ["Workbook build note", "Definitions are OCR/PDF-text extracted and include source PDF page references."],
];
summary.getRange("A4:A11").format = { font: { bold: true, color: "#17365D" }, fill: "#EAF3F8" };
summary.getRange("D4:D8").format = { font: { bold: true, color: "#17365D" }, fill: "#EAF3F8" };
summary.getRange("B4:B11").format = { wrapText: true };
summary.getRange("E4:E8").format = { wrapText: true };
summary.getRange("A1:H1").format.rowHeightPx = 34;
summary.getRange("A2:H2").format.rowHeightPx = 26;
summary.getRange("A4:E11").format.rowHeightPx = 38;
summary.getRange("A13:F13").values = [["System", "Title", "Subsystem Rows", "First PDF Page", "Last PDF Page", "SSSN Root"]];
styleHeader(summary.getRange("A13:F13"));
const summaryRows = systems.map((systemRow) => {
  const childRows = rows.filter((r) => r.system_context === systemRow.system);
  return [
    systemRow.system,
    systemRow.title,
    childRows.filter((r) => r.level === "Subsystem").length,
    Math.min(...childRows.map((r) => r.pdf_page)),
    Math.max(...childRows.map((r) => r.pdf_page)),
    systemRow.sssn_pattern,
  ];
});
summary.getRangeByIndexes(13, 0, summaryRows.length, 6).values = summaryRows;
addTableIfPossible(summary, `A13:F${13 + summaryRows.length}`, "SystemSummaryTable");
summary.freezePanes.freezeRows(13);
summary.getRange("A:A").format.columnWidthPx = 120;
summary.getRange("B:B").format.columnWidthPx = 360;
summary.getRange("C:C").format.columnWidthPx = 130;
summary.getRange("D:D").format.columnWidthPx = 150;
summary.getRange("E:E").format.columnWidthPx = 150;
summary.getRange("F:F").format.columnWidthPx = 175;
summary.getRange("A13:F13").format.rowHeightPx = 28;

structure.getRange("A1:J1").merge();
structure.getRange("A1:J1").values = [["System / Subsystem Structure"]];
structure.getRange("A1:J1").format = {
  fill: "#1F4E78",
  font: { bold: true, color: "#FFFFFF", size: 15 },
  verticalAlignment: "Center",
};
const structureHeaders = [
  "Level",
  "System",
  "Subsystem",
  "SSSN Pattern",
  "Title",
  "Definition",
  "System Context",
  "System Title Context",
  "Source PDF Page",
  "Source",
];
structure.getRange("A3:J3").values = [structureHeaders];
styleHeader(structure.getRange("A3:J3"));
const structureValues = rows.map((r) => [
  r.level,
  r.system,
  r.subsystem,
  r.sssn_pattern,
  r.title,
  r.definition,
  r.system_context,
  r.system_title_context,
  r.pdf_page,
  "MIL-STD-1808C_CHG-3.pdf",
]);
structure.getRangeByIndexes(3, 0, structureValues.length, structureHeaders.length).values = structureValues;
addTableIfPossible(structure, `A3:J${3 + structureValues.length}`, "StructureTable");
structure.freezePanes.freezeRows(3);
structure.getRange("A:D").format.columnWidthPx = 100;
structure.getRange("E:E").format.columnWidthPx = 260;
structure.getRange("F:F").format.columnWidthPx = 520;
structure.getRange("G:G").format.columnWidthPx = 100;
structure.getRange("H:H").format.columnWidthPx = 260;
structure.getRange("I:J").format.columnWidthPx = 110;
structure.getRange(`E4:F${3 + structureValues.length}`).format = { wrapText: true, verticalAlignment: "Top" };
structure.getRange(`H4:H${3 + structureValues.length}`).format = { wrapText: true, verticalAlignment: "Top" };

elements.getRange("A1:F1").merge();
elements.getRange("A1:F1").values = [["SSSN Number Composition"]];
elements.getRange("A1:F1").format = {
  fill: "#1F4E78",
  font: { bold: true, color: "#FFFFFF", size: 15 },
};
const elementHeaders = ["Order", "Element", "Digits", "Example", "Meaning", "Example SSSN"];
elements.getRange("A3:F3").values = [elementHeaders];
styleHeader(elements.getRange("A3:F3"));
elements.getRangeByIndexes(3, 0, data.sssn_elements.length, elementHeaders.length).values =
  data.sssn_elements.map((r) => [r.element_order, r.element, r.digits, r.example, r.meaning, r.example_sssn]);
addTableIfPossible(elements, `A3:F${3 + data.sssn_elements.length}`, "SSSNElementsTable");
elements.freezePanes.freezeRows(3);
elements.getRange("A:A").format.columnWidthPx = 70;
elements.getRange("B:D").format.columnWidthPx = 135;
elements.getRange("E:E").format.columnWidthPx = 470;
elements.getRange("F:F").format.columnWidthPx = 180;
elements.getRange(`E4:F${3 + data.sssn_elements.length}`).format = { wrapText: true };

outline.getRange("A1:D1").merge();
outline.getRange("A1:D1").values = [["Document Outline"]];
outline.getRange("A1:D1").format = {
  fill: "#1F4E78",
  font: { bold: true, color: "#FFFFFF", size: 15 },
};
const outlineHeaders = ["Section", "Title", "Page", "Description"];
outline.getRange("A3:D3").values = [outlineHeaders];
styleHeader(outline.getRange("A3:D3"));
outline.getRangeByIndexes(3, 0, data.outline.length, outlineHeaders.length).values =
  data.outline.map((r) => [r.section, r.title, r.page, r.description]);
addTableIfPossible(outline, `A3:D${3 + data.outline.length}`, "DocumentOutlineTable");
outline.freezePanes.freezeRows(3);
outline.getRange("A:A").format.columnWidthPx = 100;
outline.getRange("B:B").format.columnWidthPx = 250;
outline.getRange("C:C").format.columnWidthPx = 80;
outline.getRange("D:D").format.columnWidthPx = 540;
outline.getRange(`D4:D${3 + data.outline.length}`).format = { wrapText: true };

notes.getRange("A1:B1").merge();
notes.getRange("A1:B1").values = [["Source Notes"]];
notes.getRange("A1:B1").format = {
  fill: "#1F4E78",
  font: { bold: true, color: "#FFFFFF", size: 15 },
};
notes.getRange("A3:B10").values = [
  ["Official record", "ASSIST QuickSearch document details for ident_number=72076"],
  ["Downloaded file", "MIL-STD-1808C_CHG-3.pdf"],
  ["Current revision captured", "Revision C Change 3"],
  ["Document date", "14 May 2025"],
  ["PDF endpoint token", "5794746.72076"],
  ["Extraction method", "pypdf layout extraction into fixed columns using each page's table header positions"],
  ["Known limitation", "Definitions inherit the source PDF's text extraction quirks; the Source PDF Page column is included for audit back to the official PDF."],
  ["Generated workbook", outputPath],
];
notes.getRange("A3:A10").format = { font: { bold: true, color: "#17365D" }, fill: "#EAF3F8" };
notes.getRange("B3:B10").format = { wrapText: true };
notes.getRange("A:A").format.columnWidthPx = 180;
notes.getRange("B:B").format.columnWidthPx = 650;

for (const sheet of [summary, structure, elements, outline, notes]) {
  const used = sheet.getUsedRange();
  used.format.verticalAlignment = "Top";
}

const inspections = [];
inspections.push(await workbook.inspect({ kind: "table", range: "Summary!A1:H20", tableMaxRows: 20, tableMaxCols: 8 }));
inspections.push(await workbook.inspect({ kind: "table", range: "System Structure!A3:J12", tableMaxRows: 10, tableMaxCols: 10 }));
inspections.push(await workbook.inspect({
  kind: "match",
  searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
  options: { useRegex: true, maxResults: 100 },
  summary: "final formula error scan",
}));
for (const [index, inspection] of inspections.entries()) {
  console.log(`INSPECT ${index + 1}`);
  console.log(inspection.ndjson);
}

await fs.mkdir(outputDir, { recursive: true });
const previewRanges = {
  "Summary": "A1:H35",
  "System Structure": "A1:J30",
  "SSSN Elements": "A1:F12",
  "Document Outline": "A1:D18",
  "Source Notes": "A1:B12",
};
for (const [sheetName, range] of Object.entries(previewRanges)) {
  const preview = await workbook.render({ sheetName, range, scale: 1, format: "png" });
  await fs.writeFile(
    path.join(outputDir, `${sheetName.replaceAll(" ", "_")}.png`),
    new Uint8Array(await preview.arrayBuffer())
  );
}

const xlsx = await SpreadsheetFile.exportXlsx(workbook);
await xlsx.save(outputPath);
console.log(`Saved ${outputPath}`);
