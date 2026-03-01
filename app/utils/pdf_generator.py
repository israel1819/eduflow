# =============================================================================
# app/utils/pdf_generator.py
# =============================================================================
# PDF generation using WeasyPrint + Jinja2 templating.
# Upload generated PDFs to AWS S3 and return a presigned download URL.
# =============================================================================

import asyncio
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Jinja2 Template Environment
# ---------------------------------------------------------------------------
try:
    from jinja2 import Environment, FileSystemLoader

    TEMPLATE_DIR = Path(__file__).parent.parent / "templates" / "pdf"
    jinja_env = Environment(
        loader=FileSystemLoader(str(TEMPLATE_DIR)),
        autoescape=True,
    )
except ImportError:
    jinja_env = None
    logger.warning("Jinja2 not installed — PDF templates unavailable")


def _render_template(template_name: str, data: dict) -> str:
    """Render a Jinja2 HTML template to a string."""
    if jinja_env is None:
        raise RuntimeError("Jinja2 not installed. Run: pip install jinja2")
    template = jinja_env.get_template(template_name)
    return template.render(**data)


# ---------------------------------------------------------------------------
# PDF generation functions
# ---------------------------------------------------------------------------

def generate_fee_receipt(data: dict) -> bytes:
    """
    Generate a fee payment receipt PDF.

    Args:
        data: Dict with keys: student_name, roll_no, fee_type, amount,
              payment_id, gateway_ref, paid_at, college_name.

    Returns:
        PDF file as bytes.
    """
    try:
        from weasyprint import HTML

        # If template file doesn't exist, use inline fallback HTML
        try:
            html_string = _render_template("receipt.html", data)
        except Exception:
            html_string = _inline_receipt_html(data)

        pdf_bytes = HTML(string=html_string).write_pdf()
        return pdf_bytes

    except ImportError:
        logger.error("WeasyPrint not installed. Run: pip install weasyprint")
        raise RuntimeError("PDF generation unavailable — WeasyPrint not installed")


def _inline_receipt_html(data: dict) -> str:
    """Fallback inline receipt HTML (no template file needed)."""
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body {{ font-family: Arial, sans-serif; margin: 0; padding: 40px; color: #1a1a2e; }}
        .header {{ background: #E8531A; color: white; padding: 24px; text-align: center; border-radius: 8px 8px 0 0; }}
        .header h1 {{ margin: 0; font-size: 28px; }}
        .container {{ border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px; padding: 32px; }}
        .paid-badge {{ background: #16a34a; color: white; font-size: 24px; font-weight: 700;
                       padding: 8px 24px; border-radius: 999px; display: inline-block; margin: 16px 0; }}
        table {{ width: 100%; border-collapse: collapse; margin: 20px 0; }}
        td {{ padding: 10px 14px; border-bottom: 1px solid #f3f4f6; }}
        td:first-child {{ color: #6b7280; width: 40%; }}
        .amount {{ font-size: 36px; font-weight: 700; color: #16a34a; text-align: center; margin: 20px 0; }}
        .footer {{ text-align: center; color: #9ca3af; font-size: 12px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="header">
        <h1>EduFlow</h1>
        <p style="margin:4px 0 0;opacity:.8;">Fee Payment Receipt</p>
      </div>
      <div class="container">
        <div style="text-align:center;">
          <div class="paid-badge">✓ PAID</div>
        </div>
        <div class="amount">{data.get('amount', 'N/A')}</div>
        <table>
          <tr><td>Student Name</td><td><b>{data.get('student_name', 'N/A')}</b></td></tr>
          <tr><td>Roll Number</td><td>{data.get('roll_no', 'N/A')}</td></tr>
          <tr><td>Fee Type</td><td>{data.get('fee_type', 'N/A')}</td></tr>
          <tr><td>Payment ID</td><td>{data.get('payment_id', 'N/A')}</td></tr>
          <tr><td>Gateway Reference</td><td>{data.get('gateway_ref', 'N/A')}</td></tr>
          <tr><td>College</td><td>{data.get('college_name', 'EduFlow College')}</td></tr>
          <tr><td>Date & Time</td><td>{data.get('paid_at', 'N/A')}</td></tr>
        </table>
        <p class="footer">
          This is a computer-generated receipt. No signature required.<br>
          {data.get('college_name', 'EduFlow')} — EduFlow Platform
        </p>
      </div>
    </body>
    </html>
    """


def generate_attendance_report(data: dict) -> bytes:
    """
    Generate an attendance report PDF.

    Args:
        data: Dict with keys: student_name, period, subjects (list of dicts).
    """
    try:
        from weasyprint import HTML

        subjects_rows = ""
        for s in data.get("subjects", []):
            pct = s.get("percentage", 0)
            color = "#16a34a" if pct >= 75 else ("#ca8a04" if pct >= 60 else "#dc2626")
            subjects_rows += f"""
            <tr>
              <td>{s['subject_name']}</td>
              <td style="text-align:center;">{s['present']}</td>
              <td style="text-align:center;">{s['absent']}</td>
              <td style="text-align:center;">{s['leave']}</td>
              <td style="text-align:center;background:{color};color:white;font-weight:600;">{pct:.1f}%</td>
            </tr>"""

        html_string = f"""
        <!DOCTYPE html><html><head><meta charset="UTF-8">
        <style>
          body {{ font-family: Arial, sans-serif; padding: 40px; color: #1a1a2e; }}
          .header {{ background: #E8531A; color: white; padding: 20px; border-radius: 8px; margin-bottom:24px; }}
          table {{ width: 100%; border-collapse: collapse; }}
          th {{ background: #1a1a2e; color: white; padding: 10px 14px; text-align:left; }}
          td {{ padding: 10px 14px; border-bottom: 1px solid #f3f4f6; }}
        </style>
        </head><body>
        <div class="header">
          <h2 style="margin:0;">Attendance Report</h2>
          <p style="margin:4px 0 0;opacity:.8;">{data.get('student_name')} · {data.get('period')}</p>
        </div>
        <table>
          <tr>
            <th>Subject</th><th>Present</th><th>Absent</th><th>Leave</th><th>%</th>
          </tr>
          {subjects_rows}
        </table>
        </body></html>
        """
        return HTML(string=html_string).write_pdf()

    except ImportError:
        raise RuntimeError("WeasyPrint not installed")


# ---------------------------------------------------------------------------
# S3 upload
# ---------------------------------------------------------------------------

async def upload_pdf_to_s3(pdf_bytes: bytes, key: str) -> str:
    """
    Upload PDF bytes to AWS S3 and return a presigned download URL.

    Args:
        pdf_bytes: The raw PDF bytes.
        key: S3 object key, e.g. "receipts/student_id/payment_id.pdf"

    Returns:
        Presigned URL valid for 1 hour (3600 seconds).
    """
    from app.core.config import settings

    if not settings.AWS_S3_BUCKET:
        logger.warning("AWS_S3_BUCKET not configured — returning placeholder URL")
        return f"https://storage.example.com/{key}"

    def _upload_sync():
        import boto3
        s3 = boto3.client(
            "s3",
            region_name=settings.AWS_REGION,
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        )
        s3.put_object(
            Body=pdf_bytes,
            Bucket=settings.AWS_S3_BUCKET,
            Key=key,
            ContentType="application/pdf",
        )
        # Generate presigned URL valid for 1 hour
        url = s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.AWS_S3_BUCKET, "Key": key},
            ExpiresIn=3600,
        )
        return url

    # Run blocking boto3 calls in thread executor to not block async loop
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _upload_sync)
