
import nodemailer from "nodemailer";

// ==========================================
// GMAIL EMAIL SERVICE
// ==========================================

const emailUser = process.env.EMAIL_USER;
const emailPassword = process.env.EMAIL_APP_PASSWORD;

const transporter =
  emailUser && emailPassword
    ? nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: emailUser,
          pass: emailPassword,
        },
      })
    : null;

// ==========================================
// SEND EMAIL
// ==========================================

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
  if (!transporter || !emailUser) {
    console.error("Email service is not configured.");
    return false;
  }

  try {
    await transporter.sendMail({
      from: `"Canaanland Chapel" <${emailUser}>`,
      to,
      subject,
      html,
      text,
    });

    console.log(`Email sent successfully to ${to}`);
    return true;
  } catch (error) {
    console.error("Email sending failed:", error);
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
  const safeName = fullName.replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character] || character);

  const safeDepartment = departmentName.replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character] || character);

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
    text: `Dear ${fullName},\n\n${content.heading}\n\n${type === "submitted" ? "Your application has been received and is awaiting review." : content.message.replace(/<[^>]*>/g, "")}\n\nDepartment: ${departmentName}\n\nCanaanland Chapel`,
  });
}