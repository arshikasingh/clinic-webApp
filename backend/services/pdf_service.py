"""PDF generation for invoices + prescriptions using reportlab."""
from io import BytesIO
from datetime import datetime

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
)


GREEN = colors.HexColor("#3A5A40")
MUTED = colors.HexColor("#5C6B61")


def _styles():
    s = getSampleStyleSheet()
    s.add(ParagraphStyle(name="H1", fontName="Helvetica-Bold", fontSize=18,
                          textColor=GREEN, spaceAfter=6))
    s.add(ParagraphStyle(name="Eyebrow", fontName="Helvetica", fontSize=8,
                          textColor=MUTED, spaceAfter=4))
    s.add(ParagraphStyle(name="Muted", fontName="Helvetica", fontSize=9,
                          textColor=MUTED))
    s.add(ParagraphStyle(name="Body9", fontName="Helvetica", fontSize=9, leading=13))
    return s


def invoice_pdf(invoice: dict, patient: dict, org: dict) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm,
                            rightMargin=18 * mm, topMargin=18 * mm,
                            bottomMargin=18 * mm)
    s = _styles()
    story = []
    story.append(Paragraph(org.get("name", "Clinic"), s["H1"]))
    story.append(Paragraph("INVOICE", s["Eyebrow"]))
    story.append(Spacer(1, 6))

    meta = [
        [Paragraph("<b>Invoice #</b>", s["Body9"]), Paragraph(invoice.get("number", "—"), s["Body9"]),
         Paragraph("<b>Date</b>", s["Body9"]), Paragraph((invoice.get("created_at", "") or "")[:10], s["Body9"])],
        [Paragraph("<b>Patient</b>", s["Body9"]), Paragraph(patient.get("name", "—"), s["Body9"]),
         Paragraph("<b>Phone</b>", s["Body9"]), Paragraph(patient.get("phone", "—"), s["Body9"])],
    ]
    t = Table(meta, colWidths=[28 * mm, 60 * mm, 28 * mm, 60 * mm])
    t.setStyle(TableStyle([("BOTTOMPADDING", (0, 0), (-1, -1), 4)]))
    story.append(t)
    story.append(Spacer(1, 14))

    data = [["#", "Description", "Qty", "Amount", "Total"]]
    for i, ln in enumerate(invoice.get("lines", []), 1):
        total = ln["amount"] * ln["qty"]
        data.append([str(i), ln["description"], str(ln["qty"]),
                     f"₹{ln['amount']:.2f}", f"₹{total:.2f}"])
    items = Table(data, colWidths=[12 * mm, 90 * mm, 18 * mm, 28 * mm, 28 * mm])
    items.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), GREEN),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#E5E8E5")),
        ("ALIGN", (2, 1), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(items)
    story.append(Spacer(1, 10))

    tot = [
        ["Subtotal", f"₹{invoice.get('subtotal', 0):.2f}"],
        [f"Tax ({invoice.get('tax_pct', 0)}%)", f"₹{invoice.get('tax', 0):.2f}"],
        ["Discount", f"-₹{invoice.get('discount', 0):.2f}"],
        ["Total", f"₹{invoice.get('total', 0):.2f}"],
        ["Paid", f"₹{invoice.get('paid', 0):.2f}"],
        ["Balance", f"₹{max(invoice.get('total', 0) - invoice.get('paid', 0), 0):.2f}"],
    ]
    tt = Table(tot, colWidths=[60 * mm, 40 * mm], hAlign="RIGHT")
    tt.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("LINEABOVE", (0, 3), (-1, 3), 0.6, GREEN),
        ("FONTNAME", (0, 3), (-1, 3), "Helvetica-Bold"),
    ]))
    story.append(tt)
    story.append(Spacer(1, 22))
    story.append(Paragraph(f"Status: <b>{invoice.get('status', 'unpaid').upper()}</b>", s["Body9"]))
    story.append(Spacer(1, 12))
    story.append(Paragraph(f"Generated {datetime.now().strftime('%d %b %Y, %H:%M')} · {org.get('name', '')}", s["Muted"]))

    doc.build(story)
    return buf.getvalue()


def prescription_pdf(rx: dict, patient: dict, org: dict) -> bytes:
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm,
                            rightMargin=18 * mm, topMargin=18 * mm,
                            bottomMargin=18 * mm)
    s = _styles()
    story = []
    story.append(Paragraph(org.get("name", "Clinic"), s["H1"]))
    story.append(Paragraph("PRESCRIPTION (Rx)", s["Eyebrow"]))
    story.append(Spacer(1, 6))

    meta = [
        [Paragraph("<b>Patient</b>", s["Body9"]), Paragraph(patient.get("name", "—"), s["Body9"]),
         Paragraph("<b>Date</b>", s["Body9"]), Paragraph((rx.get("created_at", "") or "")[:10], s["Body9"])],
        [Paragraph("<b>Phone</b>", s["Body9"]), Paragraph(patient.get("phone", "—"), s["Body9"]),
         Paragraph("<b>Doctor</b>", s["Body9"]), Paragraph(rx.get("doctor_name", "—"), s["Body9"])],
    ]
    t = Table(meta, colWidths=[28 * mm, 60 * mm, 28 * mm, 60 * mm])
    story.append(t)
    story.append(Spacer(1, 12))

    story.append(Paragraph(f"<b>Diagnosis:</b> {rx.get('diagnosis', '—')}", s["Body9"]))
    if rx.get("symptoms"):
        story.append(Paragraph(f"<b>Symptoms:</b> {rx['symptoms']}", s["Body9"]))
    story.append(Spacer(1, 10))

    data = [["Medicine", "Dosage", "Frequency", "Duration"]]
    for it in rx.get("items", []):
        data.append([it.get("medicine", ""), it.get("dosage", ""),
                     it.get("frequency", ""), it.get("duration", "")])
    tbl = Table(data, colWidths=[60 * mm, 35 * mm, 35 * mm, 40 * mm])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), GREEN),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#E5E8E5")),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 14))

    if rx.get("advice"):
        story.append(Paragraph(f"<b>Advice:</b> {rx['advice']}", s["Body9"]))
    story.append(Spacer(1, 28))
    story.append(Paragraph("____________________________", s["Body9"]))
    story.append(Paragraph(f"<b>{rx.get('doctor_name', '')}</b>", s["Body9"]))
    story.append(Paragraph("Signature", s["Muted"]))

    doc.build(story)
    return buf.getvalue()
