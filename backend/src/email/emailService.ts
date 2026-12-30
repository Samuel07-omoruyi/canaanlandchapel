
const brevoApiKey = process.env.BREVO_API_KEY;
const emailUser = process.env.EMAIL_USER || "canaanlandchapel@gmail.com";

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
}: EmailOptions): Promise<boolean> {
  if (!brevoApiKey || !emailUser) {
    console.error("Brevo email service is not configured.");
    return false;
  }

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api-key": brevoApiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: "Canaanland Chapel",
          email: emailUser,
        },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });

    const responseBody = await response.text();

    if (!response.ok) {
      console.error(
        `Brevo email failed (${response.status}):`,
        responseBody
      );
      return false;
    }

    console.log(`Email sent successfully to ${to}:`, responseBody);
    return true;
  } catch (error) {
    console.error("Brevo email sending failed:", error);
    return false;
  }
}

// ==========================================
// MEMBERSHIP EMAIL NOTIFICATIONS
// ==========================================

type MembershipEmailType = "submitted" | "approved" | "rejected";

interface MembershipEmailOptions {
  to: string;
  fullName: string;
  departmentName: string;
  type: MembershipEmailType;
}

export async function sendMembershipEmail({
  to,
  fullName,
  departmentName,
  type,
}: MembershipEmailOptions): Promise<boolean> {
  const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    })[character] || character);

  const safeName = escapeHtml(fullName);
  const safeDepartment = escapeHtml(departmentName);

  const messages = {
    submitted: {
      subject: "Membership Application Received | Canaanland Chapel",
      heading: "Application Received",
      message: `Thank you for applying to join the ${safeDepartment} at Canaanland Chapel. Your application has been received and is awaiting review.`,
    },
    approved: {
      subject: "Membership Application Approved | Canaanland Chapel",
      heading: "Congratulations! Your Application Is Approved",
      message: `We are delighted to inform you that your membership application has been approved. You have been accepted into the ${safeDepartment}. We look forward to growing together in faith and service.`,
    },
    rejected: {
      subject: "Membership Application Update | Canaanland Chapel",
      heading: "Membership Application Update",
      message: `Thank you for your interest in joining the ${safeDepartment} at Canaanland Chapel. After reviewing your application, we are unable to approve it at this time. We appreciate your interest and encourage you to remain connected with our church.`,
    },
  };

  const content = messages[type];

  return sendEmail({
    to,
    subject: content.subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; color: #333; line-height: 1.6;">
        <div style="background: #1c2541; padding: 25px; text-align: center; color: white;">
          <h2 style="margin: 0;">Canaanland Chapel</h2>
          <p style="margin-bottom: 0;">The Land of Promise</p>
        </div>

        <div style="padding: 30px 20px;">
          <p>Dear ${safeName},</p>

          <h2 style="color: #1c2541;">${content.heading}</h2>

          <p>${content.message}</p>

          <p><strong>Department:</strong> ${safeDepartment}</p>

          <p>Thank you for connecting with Canaanland Chapel.</p>

          <p>God bless you.</p>

          <p><strong>Canaanland Chapel</strong></p>
        </div>
      </div>
    `,
    text: `Dear ${fullName},

${content.heading}

${content.message}

Department: ${departmentName}

Canaanland Chapel`,
  });
}
