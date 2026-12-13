
from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


def generate_invoice_pdf(invoice, customer):
    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "InvoiceTitle",
        parent=styles["Title"],
        alignment=TA_CENTER,
        fontSize=24,
        spaceAfter=15,
    )

    right_style = ParagraphStyle(
        "RightAligned",
        parent=styles["Normal"],
        alignment=TA_RIGHT,
    )

    story = []

    story.append(Paragraph("INVOICE", title_style))
    story.append(Spacer(1, 10))

    invoice_details = [
        ["Invoice Number:", invoice.invoice_number],
        ["Issue Date:", str(invoice.issue_date)],
        ["Due Date:", str(invoice.due_date)],
        ["Status:", invoice.status.upper()],
    ]

    details_table = Table(invoice_details, colWidths=[45 * mm, 100 * mm])
    details_table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))

    story.append(details_table)
    story.append(Spacer(1, 20))

    story.append(Paragraph("<b>Bill To</b>", styles["Heading2"]))
    story.append(Paragraph(customer.company_name, styles["Normal"]))

    if customer.contact_person:
        story.append(Paragraph(customer.contact_person, styles["Normal"]))

    if customer.email:
        story.append(Paragraph(customer.email, styles["Normal"]))

    if customer.billing_address:
        story.append(Paragraph(customer.billing_address, styles["Normal"]))

    story.append(Spacer(1, 20))

    item_data = [
        ["Description", "Quantity", "Unit Price", "Total"]
    ]

    for item in invoice.items:
        item_data.append([
            item.description,
            str(item.quantity),
            f"{invoice.currency} {item.unit_price:.2f}",
            f"{invoice.currency} {item.line_total:.2f}",
        ])

    items_table = Table(
        item_data,
        colWidths=[75 * mm, 25 * mm, 35 * mm, 35 * mm],
        repeatRows=1,
    )

    items_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#243B53")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("ALIGN", (1, 1), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
    ]))

    story.append(items_table)
    story.append(Spacer(1, 20))

    totals_data = [
        ["Subtotal", f"{invoice.currency} {invoice.subtotal:.2f}"],
        [f"VAT ({invoice.vat_rate}%)", f"{invoice.currency} {invoice.vat_amount:.2f}"],
        ["Total", f"{invoice.currency} {invoice.total_amount:.2f}"],
    ]

    totals_table = Table(
        totals_data,
        colWidths=[120 * mm, 50 * mm],
        hAlign="RIGHT",
    )

    totals_table.setStyle(TableStyle([
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("LINEABOVE", (0, -1), (-1, -1), 1, colors.black),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))

    story.append(totals_table)

    document.build(story)

    buffer.seek(0)
    return buffer
