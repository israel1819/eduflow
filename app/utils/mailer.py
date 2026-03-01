# =============================================================================
# app/utils/mailer.py
# =============================================================================
# Email sending utility using SendGrid.
#
# DESIGN: Email failures must NEVER crash the main application flow.
# All send functions catch exceptions internally and log them.
# The brand color is #E8531A (EduFlow orange).
# =============================================================================

import logging
from app.core.config import settings

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Brand color and base template
# ---------------------------------------------------------------------------
BRAND_COLOR = "#E8531A"


def _base_html(title: str, body_content: str, cta_url: str = "", cta_text: str = "") -> str:
    """
    Reusable email wrapper: narrow 600px responsive container with brand header.
    All styles are inlined for maximum email client compatibility.
    """
    cta_block = f"""
      <div style="text-align:center;margin:30px 0;">
        <a href="{cta_url}" style="background:{BRAND_COLOR};color:#fff;
           padding:12px 28px;border-radius:6px;text-decoration:none;
           font-weight:600;font-size:15px;">
          {cta_text}
        </a>
      </div>
    """ if cta_url else ""

    return f"""
    <!DOCTYPE html>
    <html lang="en">
    <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
      <div style="max-width:600px;margin:40px auto;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.1);">
        <!-- Header -->
        <div style="background:{BRAND_COLOR};padding:24px;text-align:center;">
          <h1 style="margin:0;color:#fff;font-size:24px;letter-spacing:-0.5px;">EduFlow</h1>
          <p style="margin:4px 0 0;color:rgba(255,255,255,.8);font-size:13px;">Education Workflow Management</p>
        </div>
        <!-- Body -->
        <div style="padding:32px 40px;">
          <h2 style="color:#1a1a2e;margin-top:0;">{title}</h2>
          {body_content}
          {cta_block}
        </div>
        <!-- Footer -->
        <div style="background:#f4f4f5;padding:16px;text-align:center;font-size:12px;color:#9ca3af;">
          This email was sent by EduFlow. Please do not reply to this email.
        </div>
      </div>
    </body>
    </html>
    """


# ---------------------------------------------------------------------------
# Template functions — each returns an HTML string ready to send
# ---------------------------------------------------------------------------

def absence_alert_html(student_name: str, date: str, subject: str, pct: float) -> str:
    color = "#16a34a" if pct >= 75 else ("#ca8a04" if pct >= 60 else "#dc2626")
    return _base_html(
        title="Attendance Alert",
        body_content=f"""
        <p>Dear <b>{student_name}</b>,</p>
        <p>You were marked <b style="color:#dc2626;">ABSENT</b> in <b>{subject}</b> on <b>{date}</b>.</p>
        <div style="background:#fef2f2;border-left:4px solid #dc2626;padding:12px 16px;border-radius:4px;margin:16px 0;">
          Your current attendance for this subject is
          <b style="color:{color};">{pct:.1f}%</b>.
          Minimum required: 75%.
        </div>
        <p style="color:#6b7280;font-size:14px;">If this is an error, contact your faculty.</p>
        """,
    )


def leave_decision_html(student_name: str, status: str, from_date: str, to_date: str, remark: str | None) -> str:
    is_approved = status == "APPROVED"
    status_color = "#16a34a" if is_approved else "#dc2626"
    badge = f"""<span style="background:{status_color};color:#fff;padding:4px 12px;border-radius:999px;font-size:13px;font-weight:600;">{status}</span>"""
    return _base_html(
        title=f"Leave Application {status.title()}",
        body_content=f"""
        <p>Dear <b>{student_name}</b>,</p>
        <p>Your leave application has been reviewed.</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:8px;color:#6b7280;">Status</td><td style="padding:8px;">{badge}</td></tr>
          <tr><td style="padding:8px;color:#6b7280;">Period</td><td style="padding:8px;">{from_date} → {to_date}</td></tr>
          {"<tr><td style='padding:8px;color:#6b7280;'>Remark</td><td style='padding:8px;'>" + remark + "</td></tr>" if remark else ""}
        </table>
        """,
        cta_url="http://localhost:3000/leave",
        cta_text="View Leave History →",
    )


def fee_receipt_html(student_name: str, amount: str, payment_id: str, paid_at: str, receipt_url: str) -> str:
    return _base_html(
        title="Payment Confirmation",
        body_content=f"""
        <p>Dear <b>{student_name}</b>, your payment was successful!</p>
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:20px;text-align:center;margin:16px 0;">
          <div style="font-size:36px;font-weight:700;color:#16a34a;">₹{amount}</div>
          <div style="color:#6b7280;font-size:13px;">Payment ID: {payment_id}</div>
          <div style="color:#6b7280;font-size:13px;">Paid on: {paid_at}</div>
        </div>
        <p style="font-size:13px;color:#6b7280;text-align:center;">
          This is a computer-generated receipt. No signature required.
        </p>
        """,
        cta_url=receipt_url,
        cta_text="Download PDF Receipt",
    )


def results_published_html(student_name: str, exam_title: str) -> str:
    return _base_html(
        title="Results Published",
        body_content=f"""
        <p>Dear <b>{student_name}</b>,</p>
        <p>Your results for <b>"{exam_title}"</b> are now published and available to view.</p>
        """,
        cta_url="http://localhost:3000/results",
        cta_text="View My Results →",
    )


def announcement_html(recipient_name: str, title: str, body: str, attachment_url: str | None = None) -> str:
    attach = f'<p><a href="{attachment_url}" style="color:{BRAND_COLOR};">📎 View Attachment</a></p>' if attachment_url else ""
    return _base_html(
        title=title,
        body_content=f"""
        <p>Dear <b>{recipient_name}</b>,</p>
        <div style="background:#f9fafb;border-radius:6px;padding:16px;margin:12px 0;">
          <p style="margin:0;white-space:pre-wrap;">{body}</p>
        </div>
        {attach}
        """,
    )


# ---------------------------------------------------------------------------
# Core send function
# ---------------------------------------------------------------------------

async def send_email(to: str, subject: str, html_content: str) -> None:
    """
    Send an HTML email via SendGrid.
    NEVER raises — email failure logs an error but does not crash the caller.
    """
    if not settings.SENDGRID_API_KEY:
        logger.warning("SENDGRID_API_KEY not set — skipping email to %s", to)
        return

    try:
        from sendgrid import SendGridAPIClient
        from sendgrid.helpers.mail import Mail, HtmlContent

        sg = SendGridAPIClient(settings.SENDGRID_API_KEY)
        mail = Mail(
            from_email=(settings.SENDGRID_FROM_EMAIL, settings.SENDGRID_FROM_NAME),
            to_emails=to,
            subject=subject,
            html_content=html_content,
        )
        response = sg.client.mail.send.post(request_body=mail.get())
        logger.info("Email sent to %s — status %s", to, response.status_code)

    except Exception as e:
        # Log but DO NOT propagate — email failure should not affect main flow
        logger.error("Failed to send email to %s: %s", to, str(e))
