const path = require("path");
const express = require("express");
const fileUpload = require("express-fileupload");

const app = express();
const PORT = process.env.PORT || 3000;

const services = {
  "id-card": {
    label: "ID Card Replacement",
    fee: 25,
    response: {
      Low: "2-3 business days",
      Normal: "1-3 business days",
      High: "Within 1 business day",
    },
  },
  "enrollment-letter": {
    label: "Enrollment Letter",
    fee: 10,
    response: {
      Low: "3 business days",
      Normal: "2-3 business days",
      High: "Within 1 business day",
    },
  },
  "academic-support": {
    label: "Timetable Help / Academic Support",
    fee: 0,
    response: {
      Low: "Next business day",
      Normal: "Same day or next business day",
      High: "Within 4 business hours",
    },
  },
};

const allowedUrgencies = ["Low", "Normal", "High"];
const allowedContacts = ["Email", "Phone"];
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];
const emptyForm = {
  fullName: "",
  studentId: "",
  email: "",
  programName: "",
  serviceType: "",
  urgency: "Normal",
  description: "",
  contactMethod: "Email",
};

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(
  fileUpload({
    limits: { fileSize: 2 * 1024 * 1024 },
    abortOnLimit: false,
    safeFileNames: true,
    preserveExtension: true,
  }),
);

function renderPage(res, view, page) {
  return res.render(view, {
    ...page,
    currentPath: res.req.path,
    year: new Date().getFullYear(),
  });
}

function normalizeForm(body = {}) {
  return {
    fullName: String(body.fullName || "").trim(),
    studentId: String(body.studentId || "").trim(),
    email: String(body.email || "").trim(),
    programName: String(body.programName || "").trim(),
    serviceType: String(body.serviceType || ""),
    urgency: String(body.urgency || ""),
    description: String(body.description || "").trim(),
    contactMethod: String(body.contactMethod || ""),
  };
}

function validateRequest(form, studentCard) {
  const errors = {};

  if (!form.fullName) {
    errors.fullName = "Please enter your full name.";
  } else if (form.fullName.length < 2 || form.fullName.length > 80) {
    errors.fullName = "Your name must be between 2 and 80 characters.";
  }
  if (!form.studentId) {
    errors.studentId = "Please enter your student ID.";
  } else if (!/^\d{3}-\d{3}-\d{4}$/.test(form.studentId)) {
    errors.studentId = "Use the format XXX-XXX-XXXX (digits only).";
  }

  if (!form.email) {
    errors.email = "Please enter your email address.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email)) {
    errors.email = "Enter a valid email address.";
  } else if (form.email.length > 120) {
    errors.email = "Keep the email address under 120 characters.";
  }

  if (!form.programName) {
    errors.programName = "Please enter your program name.";
  } else if (form.programName.length > 100) {
    errors.programName = "Keep the program name under 100 characters.";
  }
  if (!services[form.serviceType]) errors.serviceType = "Please select a service.";
  if (!allowedUrgencies.includes(form.urgency)) {
    errors.urgency = "Please select an urgency level.";
  }
  if (!form.description) {
    errors.description = "Please describe what you need help with.";
  } else if (form.description.length < 15) {
    errors.description = "Please provide at least 15 characters.";
  } else if (form.description.length > 1000) {
    errors.description = "Keep the description under 1,000 characters.";
  }
  if (!allowedContacts.includes(form.contactMethod)) {
    errors.contactMethod = "Please select a contact method.";
  }

  if (!studentCard || Array.isArray(studentCard)) {
    errors.studentCard = "Please upload one student card image.";
  } else if (studentCard.truncated || studentCard.size > 2 * 1024 * 1024) {
    errors.studentCard = "The image must be 2 MB or smaller.";
  } else if (!allowedImageTypes.includes(studentCard.mimetype)) {
    errors.studentCard = "Upload a JPG, PNG, or WebP image.";
  } else if (!hasValidImageSignature(studentCard.data, studentCard.mimetype)) {
    errors.studentCard = "The uploaded file does not appear to be a valid image.";
  }

  return errors;
}

function hasValidImageSignature(data, mimetype) {
  if (!Buffer.isBuffer(data) || data.length < 12) return false;

  if (mimetype === "image/jpeg") {
    return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (mimetype === "image/png") {
    return data.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  }
  if (mimetype === "image/webp") {
    return data.subarray(0, 4).toString("ascii") === "RIFF"
      && data.subarray(8, 12).toString("ascii") === "WEBP";
  }

  return false;
}

function generateRequestNumber() {
  const date = new Date();
  const datePart = date.toISOString().slice(0, 10).replaceAll("-", "");
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `SSR-${datePart}-${randomPart}`;
}

app.get("/", (req, res) => {
  renderPage(res, "index", {
    title: "Student Service Portal",
    services,
  });
});

app.get("/about", (req, res) => {
  renderPage(res, "about", { title: "About the Portal" });
});

app.get("/request", (req, res) => {
  renderPage(res, "request", {
    title: "Submit a Service Request",
    form: { ...emptyForm },
    errors: {},
    services,
  });
});

app.post("/request", (req, res) => {
  const form = normalizeForm(req.body);
  const studentCard = req.files && req.files.studentCard;
  const errors = validateRequest(form, studentCard);

  if (Object.keys(errors).length > 0) {
    return res.status(422).render("request", {
      title: "Submit a Service Request",
      currentPath: "/request",
      year: new Date().getFullYear(),
      form,
      errors,
      services,
    });
  }

  const selectedService = services[form.serviceType];
  const cardDataUrl = `data:${studentCard.mimetype};base64,${studentCard.data.toString("base64")}`;
  const processed = {
    requestNumber: generateRequestNumber(),
    submittedAt: new Intl.DateTimeFormat("en-CA", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "America/Toronto",
    }).format(new Date()),
    responseTime: selectedService.response[form.urgency],
    serviceFee: selectedService.fee === 0 ? "No fee" : `$${selectedService.fee.toFixed(2)}`,
    summary: `${form.fullName}'s ${selectedService.label.toLowerCase()} request has been received. Updates will be sent by ${form.contactMethod.toLowerCase()}.`,
  };

  return renderPage(res, "result", {
    title: "Request Confirmed",
    form,
    selectedService,
    processed,
    cardDataUrl,
    cardFileName: studentCard.name,
  });
});

app.use((req, res) => {
  res.status(404);
  renderPage(res, "404", { title: "Page Not Found" });
});

app.use((error, req, res, next) => {
  if (error && (error.code === "LIMIT_FILE_SIZE" || error.status === 413)) {
    return res.status(422).render("request", {
      title: "Submit a Service Request",
      currentPath: "/request",
      year: new Date().getFullYear(),
      form: normalizeForm(req.body),
      errors: { studentCard: "The image must be 2 MB or smaller." },
      services,
    });
  }

  console.error(error);
  return res.status(500).send("Something went wrong. Please try again.");
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Student Service Portal running at http://localhost:${PORT}`);
  });
}

module.exports = app;
