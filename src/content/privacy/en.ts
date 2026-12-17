import type { PrivacySection } from "./types";

// Wavy Privacy Policy — English. Adapted from the LOKET Privacy Policy structure to the features Wavy actually has.
// Section ids & order must match ./id.ts.
export const privacyEn: PrivacySection[] = [
  {
    id: "definition",
    title: "Definition",
    blocks: [
      {
        type: "p",
        text: 'This Privacy Policy explains how We (PT Wavy Musik, the owner and operator of the Wavy brand, together with parties that work with Us specifically to provide Our services, hereinafter referred to as "**We**" or "**Wavy**") collect, store, use, process, transfer, disclose and protect Your Personal Information. This Privacy Policy applies to every user and/or ticket buyer ("**User**") and every event organizer or event creator who publishes and manages events ("**Event Creator**") on the Wavy website and the Wavy mobile app (together, the "**Wavy Platform**"), unless regulated in a separate privacy policy.',
      },
      {
        type: "p",
        text: "Please read this Privacy Policy carefully to make sure You understand how We collect, use and process Your data. Unless otherwise defined, all capitalized terms used in this Privacy Policy have the same meaning as in the Wavy Terms and Conditions.",
      },
      { type: "p", text: "This Privacy Policy covers the following:" },
      {
        type: "ol",
        items: [
          { text: "Definition" },
          { text: "Collection of Personal Information" },
          { text: "Use of Personal Information" },
          { text: "Disclosure of Personal Information" },
          { text: "Storage of Personal Information" },
          { text: "Access and Correction of Personal Information" },
          { text: "Where We Store Your Personal Information" },
          { text: "Security of Personal Information" },
          { text: "Changes to the Privacy Policy" },
          { text: "Acknowledgement and Consent" },
          { text: "Marketing and Promotional Materials" },
          { text: "Anonymous Data" },
          { text: "Third Party Platforms" },
          { text: "How to Contact Us" },
        ],
      },
    ],
  },
  {
    id: "collection",
    title: "Collection of Personal Information",
    blocks: [
      {
        type: "p",
        text: 'We collect information that identifies, or can be used to identify, contact or locate, the person or device to whom the information relates ("**Personal Information**"). We collect information in various forms and for various purposes, including purposes permitted by applicable laws and regulations.',
      },
      {
        type: "ol",
        items: [
          {
            title: "Collection of User Personal Information",
            text: "When You create an account on the Wavy Platform or provide Your Personal Information through it, the Personal Information We collect may include: Your email address, full name, phone number, date of birth, gender and profile photo. Information linked to or combined with Personal Information, such as order numbers, e-ticket information and ticket QR codes, is also treated as Personal Information. You provide this information directly, for example when You sign in with an email verification code (OTP), sign in with Google, complete or edit Your profile, buy tickets, or contact Our customer support.",
          },
          {
            title: "Collection of Event Creator Personal Information",
            text: "We collect Event Creator Personal Information when an Event Creator registers on the Wavy Platform and uses Creator Studio. This includes: the name of the individual or organizer, email address, account password, WhatsApp number, the types of events organized, social media links, and organizer profile information (such as address, description and social media usernames). For payouts and verification, We also collect bank account details (bank name, account holder name, account number, branch and city) and legal documents according to the entity type, namely KTP for individuals, or NPWP, deed of establishment and NIB for legal entities, including the uploaded document files. We also record transaction information for the events managed by the Event Creator, including ticket orders and sales.",
          },
          {
            title: "Information We collect from You or Your device directly",
            bullets: [
              "When You register and use the Wavy Platform, You provide certain Personal Information such as Your name, email address and phone number. Users sign in with a verification code sent to their email or with a Google account; Event Creators sign in with an email and password.",
              "If You are a User, when You buy tickets You provide transaction information such as the event, ticket category, number of tickets, the protection package You choose (if any), the payment method and the total transaction amount.",
              "If You transfer a ticket to someone else, You provide the recipient's email address so that the ticket can be moved to their account.",
              "If You are an Event Creator, You provide event data, ticket categories, prices and quotas, data related to ticket management, and bank account details for withdrawing funds from ticket sales.",
              "Payments are processed by Our payment partner. Wavy records the payment method, status and amount of each transaction, but does not store Your card number or the login details of Your e-wallet or bank account.",
            ],
          },
          {
            title: "Information collected whenever You use the Wavy Platform",
            bullets: [
              "When You access the Wavy Platform, Our servers and service providers may automatically record technical information needed to run the service, such as IP address, browser or device type, operating system and access time.",
              "The Wavy website uses cookies, which are small data files stored on Your device. We use cookies to keep Event Creator and gate staff sessions signed in and to remember Your language preference. Most browsers allow You to refuse or delete cookies, but doing so may affect some functions, such as staying signed in.",
              "The Wavy mobile app stores Your sign-in session and preferences (such as language) on Your device so that You do not have to sign in every time You open the app.",
              "Wavy does not track Your device's geographic location (GPS).",
            ],
          },
          {
            title: "Information collected from third parties",
            text: "If You choose to sign in with Google, We receive information from Your Google account, such as Your name and email address, to create or link Your Wavy account. We also receive payment status information from Our payment partner to confirm Your orders. We only collect such information for the purposes for which the third party is involved.",
          },
          {
            title: "Information about third parties that You provide to Us",
            text: "You may provide Us with Personal Information about other individuals, for example the email address of a ticket recipient when You transfer a ticket. You must obtain their consent before doing so; see **Acknowledgement and Consent** below for more information.",
          },
        ],
      },
    ],
  },
  {
    id: "use",
    title: "Use of Personal Information",
    blocks: [
      {
        type: "p",
        text: "You agree to provide Personal Information to Us, and We may use Your Personal Information for the following purposes, or other purposes permitted by applicable laws and regulations:",
      },
      {
        type: "ol",
        items: [
          {
            text: "If You are a User, We may use Your Personal Information to:",
            bullets: [
              "identify and register You as a User, and administer, manage or deactivate Your account;",
              "verify Your email address through a verification code (OTP) when You sign in or deactivate Your account;",
              "provide access to the Wavy Platform, including event and concert search, event details and favorites;",
              "process ticket orders and payments, and confirm the status of Your transactions;",
              "issue e-tickets and QR codes, display them in My Tickets, and verify them at the event gate;",
              "process ticket transfers to the recipient You specify, and record transfer history;",
              "process refunds and ticket protection claims in accordance with the applicable terms;",
              "send notifications related to Your orders, tickets and account, by email or within the Wavy Platform;",
              "respond to questions, complaints and suggestions You send to Our customer support;",
              "maintain, develop, test and improve the Wavy Platform so that it better suits Your needs; and",
              "other uses in accordance with applicable laws and regulations.",
            ],
          },
          {
            text: "If You are an Event Creator, We may use Your Personal Information to:",
            bullets: [
              "identify and register You as an Event Creator, and administer, manage or verify Your account;",
              "verify Your identity and legal documents before You can withdraw funds;",
              "enable You to publish events and sell tickets to Users;",
              "process, facilitate and complete the withdrawal of funds from ticket sales to Your bank account;",
              "communicate with You and send information related to Your events, orders and account status;",
              "provide sales reports and statistics for the events You manage;",
              "display Your public organizer profile to Users;",
              "maintain, develop, test and improve the Wavy Platform, including Creator Studio; and",
              "other uses in accordance with applicable laws and regulations.",
            ],
          },
          {
            text: "Whether You are a User or an Event Creator, We may also use Your Personal Information more generally for the following purposes (in which case We will act reasonably and not use Your Personal Information beyond what is necessary for those purposes):",
            bullets: [
              "carrying out related business processes and functions;",
              "monitoring the use of the Wavy Platform and improving its performance, user experience and functions;",
              "helping resolve technical difficulties or operational problems on the Wavy Platform;",
              "producing statistical information and anonymous analytical data for testing, research, analysis and product development;",
              "preventing, detecting and investigating prohibited, illegal, unauthorized or fraudulent activities, including ticket misuse; and",
              "enabling Us to comply with obligations under applicable laws and regulations, including responding to requests from authorized institutions.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "disclosure",
    title: "Disclosure of Personal Information",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "We may disclose or share Your Personal Information with other parties for the following purposes, as well as other purposes permitted by applicable laws and regulations:",
            bullets: [
              "if You are a User, to the Event Creator of the event You buy tickets for, to the extent needed to organize the event and admit You at the gate (for example the ticket holder's name and ticket status);",
              "if You are an Event Creator, to Users, in the form of Your public organizer profile information;",
              "to the recipient of a ticket transfer, in the form of information that the ticket was sent from Your account;",
              "to Our payment partner, to process payments and confirm transaction status;",
              "to service providers that help Us run the Wavy Platform, such as data storage and hosting providers, image storage, email delivery and Google sign-in, only as far as needed for those services;",
              "if required or permitted by applicable laws and regulations, including responding to requests from regulators or law enforcement;",
              "in connection with any legal process between You and Us, or between You and another party, relating to Our services; and",
              "in an emergency concerning Your health and/or safety, to deal with the emergency.",
            ],
          },
          {
            text: "When Personal Information no longer needs to be associated with You, We will make reasonable efforts to remove that association before disclosing or sharing the information.",
          },
          { text: "We will not sell or rent Your Personal Information." },
          {
            text: "In addition to what is set out in this Privacy Policy, We may disclose and share Your Personal Information if We have notified You and obtained Your consent to do so.",
          },
        ],
      },
    ],
  },
  {
    id: "storage",
    title: "Storage of Personal Information",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "Your Personal Information will only be retained for as long as necessary to fulfil the purposes for which it was collected, or for as long as retention is required or permitted by applicable laws and regulations. We will stop retaining Personal Information, or remove the means by which it can be associated with You, once the purpose of collection is no longer needed and retention is no longer required for business or legal purposes.",
          },
          {
            text: "You can deactivate Your account at any time through the account settings on the Wavy Platform. After deactivation, Your account can no longer be accessed, but certain transaction data (such as order and payment records) may still be retained as required for financial records and legal obligations.",
          },
          {
            text: "Please note that some of Your Personal Information may still be held by other parties in certain ways (for example by the Event Creator if You are a User, or by Users if You are an Event Creator). Information exchanged through communications outside the Wavy Platform (such as phone calls, text messages or other messaging apps) may also be stored in various ways. We do not authorize or encourage such retention, and We are not responsible for Personal Information retained in that way.",
          },
        ],
      },
    ],
  },
  {
    id: "access",
    title: "Access and Correction of Personal Information",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "Subject to applicable laws and regulations, You may update Your Personal Information at any time through Your account: Users through the Account page in the Wavy app or website, and Event Creators through Creator Studio. If You are unable to do so, You may contact Us at the email address below.",
          },
          {
            text: "We may share updates to Your Personal Information with the relevant third parties if that Personal Information is still needed for the purposes described above.",
          },
          {
            text: "If You wish to see the Personal Information We hold about You, or ask how Your Personal Information has been used or disclosed by Us, please contact Us at the email address below.",
          },
          {
            text: "If You have a Wavy Platform account, You can view Your order details, tickets (including transfer history and refunds) and profile information by signing in to Your account.",
          },
        ],
      },
    ],
  },
  {
    id: "location",
    title: "Where We Store Your Personal Information",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "The Personal Information We collect is stored on the servers of the cloud service providers We use to run the Wavy Platform (including database, image storage and email delivery services). We will make reasonable efforts to ensure these providers protect Your Personal Information at a level comparable to Our commitments under this Privacy Policy.",
          },
          {
            text: "Your Personal Information may be stored or processed outside Indonesia by those service providers. In that case, We will ensure that the Personal Information remains subject to a level of protection comparable to that required by applicable laws in Indonesia and in line with Our commitments under this Privacy Policy.",
          },
        ],
      },
    ],
  },
  {
    id: "security",
    title: "Security of Personal Information",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "The confidentiality of Your Personal Information is very important to Us. We will make reasonable efforts to protect Your data and Personal Information from unauthorized access, collection, use or disclosure, as well as from unlawful processing, accidental loss, destruction or damage. However, transmitting information over the internet is never completely secure. We cannot guarantee that Personal Information You send over the internet will never be intercepted, accessed, disclosed, altered or destroyed by unauthorized third parties due to factors beyond Our control.",
          },
          {
            text: "We protect Your Personal Information by, among other things:",
            bullets: [
              "limiting access to Personal Information according to role (User, Event Creator, gate staff and Wavy team);",
              "verifying User sign-ins with a one-time code sent to the registered email address;",
              "storing Event Creator account passwords in hashed form, not as plain text;",
              "not storing Your card numbers or e-wallet and bank login details, because payments are processed by Our payment partner; and",
              "deleting or anonymizing Personal Information that is no longer needed for business or legal purposes.",
            ],
          },
          {
            text: "You are responsible for keeping Your account details confidential, including Your password, the verification codes sent to Your email, and Your e-ticket QR codes, and must not share them with anyone. If You share them, You are responsible for all actions taken through Your account. If You believe Your account has been accessed without permission, contact Us immediately and, if You are an Event Creator, change Your password. Always sign out of Your account when using a shared device.",
          },
          {
            text: "Spam, malware or viruses are not permitted on the Wavy Platform. You may not use other Users' Personal Information obtained through the Wavy Platform to send messages without their consent. If You receive a suspicious message claiming to be from Wavy, please report it to Us at the email address below.",
          },
        ],
      },
    ],
  },
  {
    id: "changes",
    title: "Changes to the Privacy Policy",
    blocks: [
      {
        type: "p",
        text: "We may review and change this Privacy Policy from time to time at Our sole discretion, to keep it in line with the development of the Wavy Platform and/or changes in legal requirements. Any changes will be published on the Wavy Platform or sent to the email address registered to Your account. You are responsible for reviewing this Privacy Policy regularly. By continuing to use the Wavy Platform, communicating with Us, or accessing and using Our services after this Privacy Policy changes, You are deemed to have accepted the Privacy Policy and its changes.",
      },
    ],
  },
  {
    id: "consent",
    title: "Acknowledgement and Consent",
    blocks: [
      {
        type: "ol",
        items: [
          {
            text: "By agreeing to this Privacy Policy, You acknowledge that You have read, understood and accepted all of its provisions. In particular, You agree and consent to Us collecting, using, sharing, disclosing, storing, transferring and/or processing Your Personal Information in accordance with this Privacy Policy.",
          },
          {
            text: "If You provide Us with Personal Information about other individuals (for example the email address of a ticket transfer recipient), You represent and warrant that You have obtained their consent, and You hereby consent on their behalf, to the collection, use, disclosure and processing of their Personal Information by Us.",
          },
          {
            text: "You may withdraw Your consent to any or all collection, use or disclosure of Your Personal Information at any time by giving Us reasonable written notice using the contact details below. Depending on the circumstances and the consent withdrawn, You may no longer be able to use the Wavy Platform or Our services, and withdrawal may result in the deactivation of Your account. Before processing the withdrawal, We will inform You of its possible consequences so that You can decide whether to proceed.",
          },
        ],
      },
    ],
  },
  {
    id: "marketing",
    title: "Marketing and Promotional Materials",
    blocks: [
      {
        type: "p",
        text: 'You consent to Us sending You information about events, promotions and other updates from Wavy through notifications within the Wavy Platform and/or email ("**Marketing Materials**"). You may choose not to receive Marketing Materials at any time by using the "unsubscribe" option in the message concerned, if available, or by contacting Us using the contact details below. If You choose not to receive them, We will still send You non-promotional messages, such as order confirmations, e-tickets, verification codes and information about Your account.',
      },
    ],
  },
  {
    id: "anonymous",
    title: "Anonymous Data",
    blocks: [
      {
        type: "p",
        text: "We may create, use or disclose data derived from Personal Information, provided that (i) all identifying elements have been removed so that the data, alone or combined with other available data, cannot be linked to or used to identify any individual, and (ii) the data has been aggregated so that it forms part of a larger dataset, for example statistics on the number of tickets sold for an event.",
      },
    ],
  },
  {
    id: "third-party",
    title: "Third Party Platforms",
    blocks: [
      {
        type: "p",
        text: "The Wavy Platform and Marketing Materials may contain links to websites or services operated by third parties, such as Event Creators' social media and payment partner pages. We do not control, and are not responsible for, those websites or services or how they collect, use, store, share or disclose data and information. Please read the terms and conditions and privacy policies of those third parties to understand how they collect and use Your Personal Information.",
      },
      {
        type: "p",
        text: "When You sign in with Google or make a payment through Our payment partner, the information You provide on their pages is also subject to the privacy policy of the relevant party.",
      },
    ],
  },
  {
    id: "contact",
    title: "How to Contact Us",
    blocks: [
      {
        type: "p",
        text: "If You wish to withdraw Your consent to the use of Your Personal Information, request access to and/or correction of Your Personal Information, have any questions, comments or concerns, or need help with technical matters, please contact Us at:",
      },
      {
        type: "contact",
        lines: [
          "PT Wavy Musik",
          "[Office address of PT Wavy Musik: to be completed]",
          "Email: support@wavy.com",
          "Phone: +62 878-3961-5005",
        ],
      },
    ],
  },
];
