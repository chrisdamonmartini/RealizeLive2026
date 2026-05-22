import json
import re
from pathlib import Path

import pypdf


PDF_PATH = Path("MIL-STD-1808C_CHG-3.pdf")
OUT_PATH = Path("tools/mil_std_1808_structure.json")


def clean_text(value: str) -> str:
    value = value.replace("\u00a0", " ")
    value = re.sub(r"\s+", " ", value).strip()
    # pypdf layout extraction sometimes inserts spaces inside common words.
    replacements = {
        "infor mation": "information",
        "instr uctions": "instructions",
        "necessar y": "necessary",
        "properl y": "properly",
        "gener al": "general",
        "auxiliar y": "auxiliary",
        "emerg ency": "emergency",
        "emer gency": "emergency",
        "reco ver": "recover",
        "reco very": "recovery",
        "remo val": "removal",
        "applicab le": "applicable",
        "oper ation": "operation",
        "oper ating": "operating",
        "mainten ance": "maintenance",
        "manuf acturer": "manufacturer",
        "protecti ve": "protective",
        "protecti on": "protection",
        "f atigue": "fatigue",
        "spectr ums": "spectrums",
        "constr uction": "construction",
        "e xternal": "external",
        "pro ximity": "proximity",
        "co vered": "covered",
        "co vering": "covering",
        "de vices": "devices",
        "le ver": "lever",
        "re garding": "regarding",
        "Instr uctions": "Instructions",
        "instr uctions": "instructions",
        "per taining": "pertaining",
        "g round": "ground",
        "ser vicing": "servicing",
        "shutdo wn": "shutdown",
        "brak e": "brake",
        "w heels": "wheels",
        "for mulas": "formulas",
        "str uctural": "structural",
        "spectr um": "spectrum",
        "w hich": "which",
        "c ycles": "cycles",
        "applicab le": "applicable",
        "necessar y": "necessary",
        "properl y": "properly",
        "specificall y": "specifically",
        "ph ysical": "physical",
        "v ariation": "variation",
        "e ffects": "effects",
        "e xpendable": "expendable",
        "e xample": "example",
        "s ystem": "system",
        "sho wing": "showing",
        "tab ulated": "tabulated",
        "f atigue": "fatigue",
        "mo ved": "moved",
        "mo vement": "movement",
        "transpor ting": "transporting",
        "transpor t": "transport",
        "por tion": "portion",
        "pro vide": "provide",
        "ear th": "earth",
        "g ravitational": "gravitational",
        "turb ulence": "turbulence",
        "par ticles": "particles",
        "te xt": "text",
        "entr y": "entry",
        "assemb lies": "assemblies",
        "str ut": "strut",
        "v ehicle": "vehicle",
        "inter nal": "internal",
        "e xplanation": "explanation",
        "char ts": "charts",
        "sho ws": "shows",
        "w alk": "walk",
        "an y": "any",
        "o verhaul": "overhaul",
        "le veling": "leveling",
        "w eigh": "weigh",
        "w eight": "weight",
        "Gra vity": "Gravity",
        "f urnish": "furnish",
        "ef fect": "effect",
        "acti ve": "active",
        "recei vers": "receivers",
        "anal ysis": "analysis",
    }
    for before, after in replacements.items():
        value = value.replace(before, after)
    value = re.sub(r"\s+([,.;:)])", r"\1", value)
    value = re.sub(r"([(])\s+", r"\1", value)
    return value


def append_piece(row: dict, field: str, piece: str) -> None:
    piece = clean_text(piece)
    if not piece:
        return
    prior = row.get(field, "")
    if prior.endswith("-"):
        row[field] = prior[:-1] + piece
    elif prior:
        row[field] = f"{prior} {piece}"
    else:
        row[field] = piece


def normalize_range(code: str) -> str:
    code = clean_text(code).upper()
    code = re.sub(r"\bTHRU\b", "THRU", code)
    code = re.sub(r"\s+", " ", code)
    return code


def extract_system_rows(reader: pypdf.PdfReader) -> list[dict]:
    rows: list[dict] = []
    current: dict | None = None
    in_table = False
    subsystem_start = 16
    title_start = 38
    definition_start = 71

    for pdf_page_idx in range(6, 104):
        text = reader.pages[pdf_page_idx].extract_text(extraction_mode="layout") or ""
        for line in text.splitlines():
            if "6.   NOTES" in line or line.strip().startswith("6. NOTES"):
                if current:
                    rows.append(current)
                    current = None
                return finalize_rows(rows)

            if "SYSTEM" in line and "SUBSYSTEM" in line and "DEFINITION" in line:
                in_table = True
                subsystem_start = line.find("SUBSYSTEM")
                title_start = line.find("TITLE")
                definition_start = line.find("DEFINITION")
                continue
            if not in_table:
                continue

            raw = line.rstrip("\n")
            stripped = raw.strip()
            if not stripped:
                continue
            first_non_space = len(raw) - len(raw.lstrip(" "))
            if (
                stripped.startswith("MIL-STD-1808")
                or stripped.startswith("w/CHANGE")
                or stripped.startswith("Source:")
                or stripped.startswith("Check the source")
                or (re.fullmatch(r"\d{1,3}", stripped) and first_non_space > 45)
            ):
                continue

            system = raw[0:subsystem_start].strip()
            subsystem = raw[subsystem_start:title_start].strip()
            title = raw[title_start:definition_start].strip()
            definition = raw[definition_start:].strip()

            if re.fullmatch(r"\d{2}", system) and subsystem and not re.fullmatch(r"\d{2}|THRU", subsystem.upper()):
                title = f"{subsystem} {title}".strip()
                subsystem = ""

            starts_new = bool(re.fullmatch(r"\d{2}", system)) or bool(re.fullmatch(r"\d{2}", subsystem))

            if current and system.upper() == "THRU":
                append_piece(current, "system", "THRU")
                if title:
                    append_piece(current, "title", title)
                if definition:
                    append_piece(current, "definition", definition)
                continue
            if current and subsystem.upper() == "THRU":
                append_piece(current, "subsystem", "THRU")
                if title:
                    append_piece(current, "title", title)
                if definition:
                    append_piece(current, "definition", definition)
                continue
            if current and current.get("system", "").endswith("THRU") and re.fullmatch(r"\d{2}", system):
                append_piece(current, "system", system)
                continue
            if current and current.get("subsystem", "").endswith("THRU") and re.fullmatch(r"\d{2}", subsystem):
                append_piece(current, "subsystem", subsystem)
                if title:
                    append_piece(current, "title", title)
                if definition:
                    append_piece(current, "definition", definition)
                continue

            if starts_new:
                if current:
                    rows.append(current)
                current = {
                    "system": normalize_range(system),
                    "subsystem": normalize_range(subsystem),
                    "title": clean_text(title),
                    "definition": clean_text(definition),
                    "pdf_page": pdf_page_idx + 1,
                }
                continue

            if current is None:
                continue

            if system.upper() == "THRU":
                append_piece(current, "system", "THRU")
            if subsystem.upper() == "THRU":
                append_piece(current, "subsystem", "THRU")
            elif subsystem and not title and not definition:
                append_piece(current, "subsystem", subsystem)
            elif subsystem and subsystem.upper() != "THRU":
                append_piece(current, "title", subsystem)

            if title:
                append_piece(current, "title", title)
            if definition:
                append_piece(current, "definition", definition)

    if current:
        rows.append(current)
    return finalize_rows(rows)


def finalize_rows(rows: list[dict]) -> list[dict]:
    current_system = ""
    current_system_title = ""
    final = []
    for row in rows:
        if row["system"]:
            current_system = row["system"]
            current_system_title = row["title"]
            level = "System"
            sssn = f"{current_system}-00-00"
        else:
            level = "Subsystem"
            sssn = f"{current_system}-{row['subsystem']}-00" if row["subsystem"] else current_system
        row["level"] = level
        row["system_context"] = current_system
        row["system_title_context"] = current_system_title
        row["sssn_pattern"] = sssn
        final.append(row)
    return final


def extract_document_outline() -> list[dict]:
    return [
        {"section": "1", "title": "Scope", "page": 1, "description": "Defines the applicability of the numbering standard."},
        {"section": "1.1", "title": "Scope", "page": 1, "description": "States the numbering requirements for aircraft, missile and space systems, engines, and ground communication-electronic equipment."},
        {"section": "1.2", "title": "Acquisition applicability", "page": 1, "description": "Applies use to Air Force acquiring activities and contractors."},
        {"section": "2", "title": "Applicable publications", "page": 1, "description": "Lists referenced specifications, standards, handbooks, and technical manuals."},
        {"section": "3", "title": "Definitions", "page": 1, "description": "Defines the SSSN dash-number breakdown."},
        {"section": "4", "title": "General requirements", "page": 1, "description": "Explains the System Subsystem Sub-subsystem Number (SSSN)."},
        {"section": "4.1.1", "title": "Number composition", "page": 2, "description": "Breaks SSSN into system, subsystem/sub-subsystem, subject, and function elements."},
        {"section": "5", "title": "Detail requirements", "page": 2, "description": "Provides the numbered system/subsystem structure used by the standard."},
        {"section": "6", "title": "Notes", "page": 100, "description": "Provides intended use, acquisition requirements, tailoring guidance, keywords, and change notation."},
        {"section": "Table I", "title": "Typical SSSN composition", "page": 101, "description": "Shows examples of system, subsystem, sub-subsystem, subject, and function numbering."},
        {"section": "Index", "title": "Index", "page": 102, "description": "Alphabetical index of major terms and systems."},
    ]


def sssn_elements() -> list[dict]:
    return [
        {
            "element_order": 1,
            "element": "System",
            "digits": "2",
            "example": "34",
            "meaning": "First element; assigned by MIL-STD-1808 for the whole system.",
            "example_sssn": "34-00-00",
        },
        {
            "element_order": 2,
            "element": "Subsystem",
            "digits": "First digit of second element",
            "example": "5",
            "meaning": "Assigned by MIL-STD-1808 for a subsystem within the system.",
            "example_sssn": "34-50-00",
        },
        {
            "element_order": 3,
            "element": "Sub-subsystem",
            "digits": "Second digit of second element",
            "example": "1",
            "meaning": "Assigned by the manufacturer when further subsystem breakout is needed.",
            "example_sssn": "34-51-00",
        },
        {
            "element_order": 4,
            "element": "Subject",
            "digits": "2 or 3",
            "example": "01 or 101",
            "meaning": "Assigned by the manufacturer; generally identifies tasks or components.",
            "example_sssn": "34-51-01 or 34-51-101",
        },
        {
            "element_order": 5,
            "element": "Function",
            "digits": "2 or 3",
            "example": "01",
            "meaning": "Used when maintenance functions are required, as prescribed by MIL-DTL-83495.",
            "example_sssn": "34-51-101-01",
        },
    ]


def main() -> None:
    reader = pypdf.PdfReader(str(PDF_PATH))
    data = {
        "metadata": {
            "source_pdf": str(PDF_PATH),
            "document": "MIL-STD-1808C(USAF) w/CHANGE 3",
            "title": "Department of Defense Interface Standard: System Subsystem Sub-subsystem Numbering",
            "document_date": "14 May 2025",
            "supersedes": "MIL-STD-1808C(USAF) w/CHANGE 2, 16 April 2020",
            "pdf_pages": len(reader.pages),
        },
        "outline": extract_document_outline(),
        "sssn_elements": sssn_elements(),
        "system_rows": extract_system_rows(reader),
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_PATH} with {len(data['system_rows'])} structure rows")


if __name__ == "__main__":
    main()
