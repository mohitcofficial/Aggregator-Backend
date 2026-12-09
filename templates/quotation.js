const escapeHTML = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const money = (value = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);

const date = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

const safeMultiline = (value = "") =>
  escapeHTML(value).replace(/\r?\n/g, "<br />");

const getCustomer = (lead = {}) => ({
  name: lead.companyName || lead.name || "Customer",
  contact: lead.name || "",
  email: lead.email || "",
  phone: lead.phoneNumber || "",
  address: lead.address || "",
});

const renderItems = (items = []) =>
  items
    .map((item, index) => {
      const location = [item.locationName, item.cityName, item.stateName]
        .filter(Boolean)
        .map(escapeHTML)
        .join(", ");

      return `
        <tr>
          <td class="center">${index + 1}</td>
          <td>
            <div class="item-name">${escapeHTML(item.service || "Service")}</div>
            ${item.planName ? `<div class="muted">${escapeHTML(item.planName)}</div>` : ""}
            ${location ? `<div class="muted">${location}</div>` : ""}
          </td>
          <td class="center">
            ${escapeHTML(item.duration ?? "—")}
            ${escapeHTML(item.durationUnit || "")}
          </td>
          <td class="center">${Number(item.quantity || 0)}</td>
          <td class="right">${money(item.unitPrice)}</td>
          <td class="right">${money(item.discount || 0)}</td>
          <td class="right amount">${money(item.total)}</td>
        </tr>
      `;
    })
    .join("");

export const generateQuotationHTML = (
  quotation,
  email = "sales@virtualxcel.in",
) => {
  const customer = getCustomer(quotation.leadId || {});
  const quotationNumber = escapeHTML(quotation.quotationNumber || "—");
  const items = quotation.items || [];
  const taxLabel = quotation.taxMode === "inclusive" ? "Tax included" : "Tax";

  const notes = quotation.notes
    ? `
      <section class="content-section">
        <div class="section-heading">Notes</div>
        <div class="paragraph">${safeMultiline(quotation.notes)}</div>
      </section>
    `
    : "";

  const terms = quotation.terms
    ? `
      <section class="content-section">
        <div class="section-heading">Terms &amp; Conditions</div>
        <div class="paragraph">${safeMultiline(quotation.terms)}</div>
      </section>
    `
    : "";

  // BENEFITS — original information retained
  const whatYouGet = `
    <section class="content-section benefits-section">
      <div class="section-heading">What You Get</div>
      <div class="benefits-grid">
        <div class="benefit-item">
          <span class="benefit-number">01</span>
          <div>
            <strong>Premium Business Address</strong>
            <p>Use your premium office address on visiting cards, letterheads, mailers, websites and all business communications until the agreement expiry date.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">02</span>
          <div>
            <strong>Registered Address Transfer</strong>
            <p>Shift your existing company's registered address to the address provided by VirtualXcel.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">03</span>
          <div>
            <strong>New Business Registration</strong>
            <p>Use the provided address for registering your new business entity.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">04</span>
          <div>
            <strong>GST Registration</strong>
            <p>Use the address for GST registration, subject to applicable requirements.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">05</span>
          <div>
            <strong>Registration Verification Support</strong>
            <p>Business and GST registration verification support at the venue.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">06</span>
          <div>
            <strong>Bank Account Verification Support</strong>
            <p>Verification support for opening your company's current account.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">07</span>
          <div>
            <strong>Mail &amp; Courier Receiving</strong>
            <p>Mail and courier receiving services are included in the plan.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">08</span>
          <div>
            <strong>Courier Sending &amp; Forwarding</strong>
            <p>Courier sending and forwarding facilities are available at additional courier charges.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">09</span>
          <div>
            <strong>Temporary Company Signage</strong>
            <p>Temporary company signage board during the verification process.</p>
          </div>
        </div>

        <div class="benefit-item">
          <span class="benefit-number">10</span>
          <div>
            <strong>Exceptional Customer Support</strong>
            <p>Dedicated customer support throughout your virtual office journey.</p>
          </div>
        </div>
      </div>
    </section>
  `;

  // DOCUMENTS — original information retained
  const documentsProvided = `
    <section class="content-section documents-section">
      <div class="section-heading">Documents We Provide</div>
      <p class="section-description">
        VirtualXcel provides the following documents and supporting paperwork for your virtual office requirements:
      </p>
      <div class="document-list">
        <div class="document-item"><span class="document-check">✓</span><span>Rent Agreement</span></div>
        <div class="document-item"><span class="document-check">✓</span><span>No Objection Certificate (NOC)</span></div>
        <div class="document-item"><span class="document-check">✓</span><span>Utility Bill (Electricity Bill)</span></div>
        <div class="document-item"><span class="document-check">✓</span><span>Master Agreement / NOC (if applicable)</span></div>
        <div class="document-item">
          <span class="document-check">✓</span>
          <span>Additional supporting documents as required in response to queries raised by MCA / ROC / GST authorities.</span>
        </div>
      </div>
    </section>
  `;

  // PAYMENT DETAILS — original information retained
  const paymentDetails = `
    <section class="content-section payment-section">
      <div class="section-heading">Payment Details</div>

      <div class="payment-card">
        <div class="payment-card-heading">UPI Payment</div>
        <div class="payment-body">
          <div class="payment-detail-row">
            <span>UPI ID</span>
            <strong>virtualxcelsolutions.62843126@hdfcbank</strong>
          </div>
        </div>
      </div>

      <div class="payment-card">
        <div class="payment-card-heading">Bank Account Details</div>
        <div class="payment-body">
          <div class="payment-detail-row"><span>Account Holder</span><strong>Virtualxcel Solutions Pvt Ltd</strong></div>
          <div class="payment-detail-row"><span>Account Number</span><strong>50200098118104</strong></div>
          <div class="payment-detail-row"><span>IFSC Code</span><strong>HDFC0000043</strong></div>
          <div class="payment-detail-row"><span>Bank Name</span><strong>HDFC BANK</strong></div>
          <div class="payment-detail-row"><span>Bank Address</span><strong>No E 143, Saket, New Delhi - 110017</strong></div>
        </div>
      </div>

      <div class="payment-note">
        <strong>Payment Instructions</strong>
        <p>Please complete the payment and share the payment receipt, UTR number or transaction details with our team to initiate your booking.</p>
      </div>
    </section>
  `;

  // BOOKING PROCESS — original information retained
  const bookingProcess = `
    <section class="content-section process-section">
      <div class="section-heading">Virtual Office Booking Process</div>
      <div class="process-intro">
        Follow these simple steps to get your VirtualXcel virtual office up and running.
      </div>

      <div class="process-timeline">
        <div class="process-step">
          <div class="process-number">01</div>
          <div class="process-content">
            <strong>Payment &amp; Booking Confirmation</strong>
            <p>Complete the payment and share the receipt, UTR number or transaction details. Your particular booking ID will then be generated.</p>
          </div>
        </div>

        <div class="process-step">
          <div class="process-number">02</div>
          <div class="process-content">
            <strong>Document Collection</strong>
            <p>Your booking will be assigned to our documentation team. You will receive an email from <strong>operation@virtualxcel.in</strong> containing the list of required documents.</p>
          </div>
        </div>

        <div class="process-step">
          <div class="process-number">03</div>
          <div class="process-content">
            <strong>Agreement Draft &amp; Approval</strong>
            <p>Our team will prepare the agreement draft for your approval. The draft will be shared via email for signing, along with the details of two witnesses.</p>
          </div>
        </div>

        <div class="process-step">
          <div class="process-number">04</div>
          <div class="process-content">
            <strong>Final Document Delivery</strong>
            <p>After completing the approval and signing process, you will receive the final agreement copy along with the NOC and utility bill.</p>
          </div>
        </div>

        <div class="process-step">
          <div class="process-number">05</div>
          <div class="process-content">
            <strong>Booking Completion</strong>
            <p>The complete process generally takes a maximum of <strong>3–4 working days</strong>, subject to timely submission of documents and approvals. Timelines may vary in exceptional cases and depending on state-specific requirements.</p>
          </div>
        </div>
      </div>
    </section>
  `;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link
  href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
  rel="stylesheet"
/>
  <title>Quotation ${quotationNumber}</title>

  <style>
    :root {
      --navy: #071a45;
      --navy-2: #102c68;
      --blue: #293fe5;
      --blue-soft: #eef1ff;
      --orange: #f7941d;
      --text: #26334d;
      --muted: #718096;
      --border: #e5eaf3;
      --surface: #f7f9fd;
      --white: #fff;
    }

    * { box-sizing: border-box; }

    html {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    body {
      margin: 0;
      background: #e9edf5;
      color: var(--text);
      font-family: Arial, Helvetica, sans-serif;
      font-family: "Plus Jakarta Sans", Arial, sans-serif;
      font-size: 11px;
      line-height: 1.6;
    }

    .document {
      width: 210mm;
      min-height: 297mm;
      margin: 24px auto;
      padding: 16mm;
      background: var(--white);
      box-shadow: 0 12px 45px rgba(7,26,69,.12);
      overflow: hidden;
    }

    .top-accent {
      height: 7px;
      background: linear-gradient(100deg,var(--navy) 0%,var(--blue) 65%,var(--orange) 100%);
      margin: -16mm -16mm 27px;
    }

    /* HEADER */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 30px;
      padding-bottom: 25px;
      border-bottom: 1px solid #e5e9ef;
    }

    .brand {
      display: flex;
      align-items: center;
      width: 260px;
      max-width: 100%;
    }

    .brand-logo {
      display: block;
      width: 100%;
      height: auto;
      max-width: 260px;
      object-fit: contain;
    }

    .tagline {
      margin-top: 7px;
      color: #53627d;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.15px;
    }
    
    .tagline {
      display: none;
    }

    .company-info {
      margin-top: 12px;
      color: #64748b;
      font-size: 10px;
      line-height: 1.8;
    }

    .quotation-heading {
      min-width: 190px;
      padding: 13px 15px;
      text-align: right;
      background: var(--blue-soft);
      border-radius: 9px;
      border-right: 4px solid var(--orange);
    }

    .quotation-heading h1 {
      margin: 0 0 5px;
      color: var(--navy);
      font-size: 20px;
      font-weight: 1000;
      letter-spacing: 1.4px;
    }

    .quotation-number {
      color: var(--blue);
      font-size: 12px;
      font-weight: 700;
      overflow-wrap: anywhere;
    }

    .meta {
      margin-top: 10px;
      color: var(--muted);
      font-size: 10px;
      line-height: 1.9;
    }

    /* SECTIONS */
    .section { margin-top: 26px; }
    .content-section { margin-top: 29px; }

    .section-heading {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
      color: var(--navy);
      font-size: 12px;
      font-weight: 800;
      letter-spacing: .65px;
      text-transform: uppercase;
      break-after: avoid;
      page-break-after: avoid;
    }

    .section-heading:before {
      content: "";
      width: 5px;
      height: 19px;
      flex-shrink: 0;
      border-radius: 5px;
      background: linear-gradient(180deg,var(--blue),var(--orange));
    }

    .section-description,
    .process-intro {
      margin: 0 0 14px;
      color: var(--muted);
      line-height: 1.8;
    }

    /* CUSTOMER */
    .customer-card {
      padding: 17px 19px;
      background: linear-gradient(110deg,#f0f3ff,#f8faff);
      border: 1px solid #dce4ff;
      border-left: 4px solid var(--blue);
      border-radius: 9px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .customer-name {
      margin-bottom: 6px;
      color: var(--navy);
      font-size: 15px;
      font-weight: 800;
    }

    .customer-detail { color: var(--muted); line-height: 1.9; }
    .customer-detail strong { color: var(--text); }

    /* TABLE */
    table {
      width: 100%;
      margin-top: 13px;
      border: 1px solid var(--border);
      border-collapse: separate;
      border-spacing: 0;
      border-radius: 8px;
      overflow: hidden;
    }

    thead { display: table-header-group; }

    th {
      padding: 11px 7px;
      background: var(--navy);
      color: #fff;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: .25px;
      text-align: left;
    }

    td {
      padding: 11px 7px;
      border-bottom: 1px solid var(--border);
      color: var(--text);
      vertical-align: top;
    }

    tbody tr:nth-child(even) { background: #f5f7ff; }
    tbody tr:last-child td { border-bottom: 0; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    .center { text-align: center; }
    .right { text-align: right; white-space: nowrap; }
    .item-name { color: var(--navy); font-size: 10px; font-weight: 800; }
    .muted { margin-top: 3px; color: var(--muted); font-size: 9px; }
    .amount { color: var(--blue); font-weight: 800; }

    /* SUMMARY */
    .summary-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 20px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .summary { width: 285px; }

    .summary-row {
      display: flex;
      justify-content: space-between;
      gap: 15px;
      padding: 8px 3px;
      border-bottom: 1px solid var(--border);
      color: var(--muted);
    }

    .summary-row strong { color: var(--text); white-space: nowrap; }

    .grand-total {
      position: relative;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      overflow: hidden;
      margin-top: 11px;
      padding: 15px;
      border-radius: 9px;
      background: linear-gradient(115deg,var(--navy),var(--blue));
      color: white;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .grand-total:after {
      content: "";
      position: absolute;
      top: -38px;
      right: -25px;
      width: 75px;
      height: 75px;
      border-radius: 50%;
      background: var(--orange);
      opacity: .85;
    }

    .grand-total span { font-size: 11px; font-weight: 700; }
    .grand-total strong {
      position: relative;
      z-index: 1;
      color: white;
      font-size: 17px;
      white-space: nowrap;
    }

    /* BENEFITS */
    .benefits-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .benefit-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px;
      border: 1px solid var(--border);
      border-top: 2px solid #dce3ff;
      border-radius: 8px;
      background: var(--surface);
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .benefit-number {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 27px;
      height: 27px;
      border-radius: 7px;
      background: var(--blue-soft);
      color: var(--blue);
      font-size: 10px;
      font-weight: 800;
    }

    .benefit-item strong {
      display: block;
      margin-bottom: 4px;
      color: var(--navy);
      font-size: 10px;
    }

    .benefit-item p {
      margin: 0;
      color: var(--muted);
      font-size: 9px;
      line-height: 1.7;
    }

    /* DOCUMENTS */
    .document-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
      padding: 16px;
      border: 1px solid var(--border);
      border-radius: 9px;
      background: var(--surface);
    }

    .document-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      color: var(--text);
      font-size: 10px;
      line-height: 1.7;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .document-check {
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 19px;
      height: 19px;
      border-radius: 50%;
      background: #e9edff;
      color: var(--blue);
      font-size: 11px;
      font-weight: 800;
    }

    /* PAYMENT */
    .payment-card {
      margin-top: 12px;
      overflow: hidden;
      border: 1px solid var(--border);
      border-radius: 9px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .payment-card-heading {
      padding: 11px 15px;
      border-left: 4px solid var(--orange);
      background: var(--navy);
      color: white;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: .3px;
    }

    .payment-body { padding: 5px 15px; }

    .payment-detail-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 15px;
      padding: 10px 0;
      border-bottom: 1px solid var(--border);
    }

    .payment-detail-row:last-child { border-bottom: 0; }
    .payment-detail-row span { flex-shrink: 0; color: var(--muted); font-size: 10px; }
    .payment-detail-row strong {
      color: var(--navy);
      font-size: 10px;
      text-align: right;
      overflow-wrap: anywhere;
    }

    .payment-note {
      margin-top: 12px;
      padding: 13px 15px;
      border: 1px solid #ffe0b8;
      border-left: 4px solid var(--orange);
      border-radius: 7px;
      background: #fff7ec;
      color: #79501e;
      font-size: 10px;
      line-height: 1.7;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .payment-note strong { color: #8b5010; }
    .payment-note p { margin: 4px 0 0; }

    /* PROCESS */
    .process-intro { font-size: 10px; }
    .process-timeline { margin-top: 17px; }

    .process-step {
      position: relative;
      display: flex;
      gap: 14px;
      padding-bottom: 21px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .process-step:last-child { padding-bottom: 0; }

    .process-number {
      position: relative;
      z-index: 1;
      display: flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      border: 3px solid #e8ebff;
      border-radius: 50%;
      background: var(--blue);
      color: white;
      font-size: 10px;
      font-weight: 800;
    }

    .process-step:not(:last-child):after {
      position: absolute;
      top: 34px;
      bottom: 0;
      left: 16px;
      width: 2px;
      background: linear-gradient(180deg,var(--blue),#dce3ff);
      content: "";
    }

    .process-content { padding-top: 3px; }
    .process-content strong { color: var(--navy); font-size: 11px; }
    .process-content p { margin: 5px 0 0; color: var(--muted); font-size: 10px; line-height: 1.8; }

    /* NOTES / TERMS */
    .paragraph {
      padding: 13px 15px;
      border: 1px solid var(--border);
      border-radius: 7px;
      background: var(--surface);
      color: var(--text);
      line-height: 1.8;
      overflow-wrap: anywhere;
    }

    /* SIGNATURE */
    .signature-area {
      display: flex;
      justify-content: flex-end;
      margin-top: 38px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .signature { width: 220px; color: var(--navy); text-align: center; }

    .signature-image {
      display: block;
      width: 150px;
      height: 65px;
      margin: 0 auto 3px;
      object-fit: contain;
    }

    .signature-line { margin-bottom: 8px; border-top: 2px solid var(--blue); }
    .signature strong { display: block; font-size: 10px; }
    .signature small { display: block; margin-top: 3px; color: var(--muted); font-size: 9px; font-weight: 400; }

    /* FOOTER */
    .footer {
      position: relative;
      margin-top: 34px;
      padding: 17px 12px 0;
      border-top: 2px solid var(--border);
      color: var(--muted);
      font-size: 9px;
      line-height: 1.9;
      text-align: center;
    }

    .footer:before {
      position: absolute;
      top: -2px;
      left: 42%;
      width: 16%;
      height: 3px;
      background: linear-gradient(90deg,var(--blue),var(--orange));
      content: "";
    }

    .footer strong { color: var(--navy); font-size: 12px; }

    @page { size: A4; margin: 0; }

    @media print {
      body { background: white; }
      .document {
        width: 210mm;
        min-height: 297mm;
        margin: 0;
        box-shadow: none;
      }

      .benefit-item,
      .document-item,
      .payment-card,
      .process-step,
      .summary-wrap,
      .signature-area {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      thead { display: table-header-group; }
      tr { break-inside: avoid; page-break-inside: avoid; }
    }

    @media screen and (max-width: 768px) {
      .document { width: 100%; margin: 0; padding: 20px; }
      .top-accent { margin: -20px -20px 24px; }
      .header { flex-direction: column; gap: 17px; }
      .quotation-heading { width: 100%; text-align: left; }
      .benefits-grid { grid-template-columns: 1fr; }
      .summary { width: 100%; max-width: 320px; }
      th, td { padding: 8px 5px; font-size: 9px; }
    }

    @media screen and (max-width: 420px) {
      .document { padding: 14px; }
      .top-accent { margin: -14px -14px 22px; }
      .brand { font-size: 26px; }
      .payment-detail-row { flex-direction: column; gap: 3px; }
      .payment-detail-row strong { text-align: left; }
    }
  </style>
</head>

<body>
  <main class="document">
    <div class="top-accent"></div>

    <header class="header">
      <div class="brand-block">
      <div class="brand">
        <img
          src="https://res.cloudinary.com/dkgrgk339/image/upload/v1796806568/LPTransparentLogo2_luckxm.png"
          alt="VirtualXcel - Work Anywhere, Grow Everywhere"
          class="brand-logo"
        />
      </div>
        <div class="tagline">WORK ANYWHERE, GROW EVERYWHERE</div>
        <div class="company-info">
          Virtual Office &amp; Business Solutions<br />
          Email: ${escapeHTML(email)}<br />
          Website: www.virtualxcel.in
        </div>
      </div>

      <div class="quotation-heading">
        <h1>QUOTATION</h1>
        <div class="quotation-number">${quotationNumber}</div>
        <div class="meta">
          <div><strong>Date:</strong> ${date(quotation.createdAt)}</div>
          <div><strong>Valid Until:</strong> ${date(quotation.validUntil)}</div>
        </div>
      </div>
    </header>

    <section class="section">
      <div class="section-heading">Prepared For</div>
      <div class="customer-card">
        <div class="customer-name">${escapeHTML(customer.name)}</div>
        <div class="customer-detail">
          ${
            customer.contact && customer.contact !== customer.name
              ? `<div><strong>Contact Person:</strong> ${escapeHTML(customer.contact)}</div>`
              : ""
          }
          ${customer.email ? `<div><strong>Email:</strong> ${escapeHTML(customer.email)}</div>` : ""}
          ${customer.phone ? `<div><strong>Phone:</strong> ${escapeHTML(customer.phone)}</div>` : ""}
          ${customer.address ? `<div><strong>Address:</strong> ${escapeHTML(customer.address)}</div>` : ""}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-heading">Quotation Details</div>
      <table>
        <thead>
          <tr>
            <th style="width:5%">#</th>
            <th style="width:31%">Service Description</th>
            <th style="width:12%">Duration</th>
            <th style="width:7%">Qty</th>
            <th style="width:15%">Unit Price</th>
            <th style="width:13%">Discount</th>
            <th style="width:17%">Total</th>
          </tr>
        </thead>
        <tbody>
          ${
            items.length
              ? renderItems(items)
              : `<tr><td colspan="7" class="center">No quotation items found.</td></tr>`
          }
        </tbody>
      </table>
    </section>

    ${
      quotation?.summaryVisibility
        ? `<section class="summary-wrap">
            <div class="summary">
              <div class="summary-row"><span>Subtotal</span><strong>${money(quotation.subtotal)}</strong></div>
              <div class="summary-row"><span>Discount</span><strong>${money(quotation.discountTotal)}</strong></div>
              <div class="summary-row"><span>Taxable Amount</span><strong>${money(quotation.taxableAmount)}</strong></div>
              <div class="summary-row"><span>${taxLabel}</span><strong>${money(quotation.taxTotal)}</strong></div>
              <div class="grand-total"><span>Grand Total</span><strong>${money(quotation.grandTotal)}</strong></div>
            </div>
          </section>`
        : ""
    }

    ${whatYouGet}
    ${documentsProvided}
    ${paymentDetails}
    ${bookingProcess}
    ${notes}
    ${terms}

    <section class="signature-area">
      <div class="signature">
        <img
          src="https://res.cloudinary.com/dkgrgk339/image/upload/v1796805184/WhatsApp_Image_2026-12-09_at_1.53.54_PM_1_spjxc4.png"
          alt="Authorized Signature"
          class="signature-image"
        />
        <div class="signature-line"></div>
        <strong>Authorized Signatory</strong>
        <small>VirtualXcel Solutions Private Limited</small>
      </div>
    </section>

    <footer class="footer">
      <strong>VirtualXcel</strong><br />
      Thank you for considering our services.<br />
      www.virtualxcel.in | ${escapeHTML(email)}
    </footer>
  </main>
</body>
</html>
  `;
};
