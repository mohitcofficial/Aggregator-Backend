import transporter from "../config/email.js";
import { catchAsyncError } from "../middleware/catchAsyncError.js";
import { City } from "../models/City.js";
import { Lead } from "../models/Lead.js";
import { Location } from "../models/Location.js";
import { State } from "../models/State.js";
import { User } from "../models/User.js";
import ErrorHandler from "../utils/ErrorHandler.js";
import { sendEmailToVision } from "../utils/sendEmail.js";
import { sendJWTToken } from "../utils/sendJWTToken.js";
import bcrypt from "bcrypt";

// export const sendMail = catchAsyncError(async (req, res, next) => {
//   const { subject, text } = req.body;
//   if (!subject) return next(new ErrorHandler("Enter subject", 401));
//   if (!text) return next(new ErrorHandler("Enter text", 401));
//   const REFRESH_TOKEN = process.env.REFRESH_TOKEN;
//   const CLIENT_ID = process.env.CLIENT_ID;
//   const CLIENT_SECRET = process.env.CLIENT_SECRET;
//   const REDIRECT_URI = process.env.REDIRECT_URI;

//   const to = process.env.to;
//   const MY_EMAIL = process.env.to;
//   //EMAIL OPTIONS
//   const from = MY_EMAIL;
//   const { name, email, phoneNumber } = req.body;
//   let { location, requirement } = req.body;
//   if (!location || location.length == 0) location = "Not Mentioned";
//   if (!requirement || location.length == 0) requirement = "Not Mentioned";

//   let ACCESS_TOKEN;
//   try {
//     const oAuth2Client = new google.auth.OAuth2(
//       CLIENT_ID,
//       CLIENT_SECRET,
//       REDIRECT_URI,
//     );
//     oAuth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });
//     ACCESS_TOKEN = await oAuth2Client.getAccessToken();
//   } catch (error) {
//     // console.error("Google OAuth failed:", error.message);
//     ACCESS_TOKEN = null;
//   }

//   try {
//     const lead = await Lead.create({
//       name,
//       email,
//       phoneNumber,
//       location,
//       requirement,
//       origin: "Mail",
//     });

//     if (ACCESS_TOKEN) {
//       const transport = createTransport({
//         service: "gmail",
//         auth: {
//           type: "OAuth2",
//           user: MY_EMAIL,
//           clientId: CLIENT_ID,
//           clientSecret: CLIENT_SECRET,
//           refreshToken: REFRESH_TOKEN,
//           accessToken: ACCESS_TOKEN,
//         },
//         tls: {
//           rejectUnauthorized: true,
//         },
//       });

//       transport.sendMail({
//         from,
//         to: [to, process.env.ADDITIONAL_EMAIL],
//         subject: `${subject} - ${new Date().getTime()}`,
//         html: text,
//       });
//       res.status(200).json({
//         success: true,
//         message: `Email Send to ${to}`,
//         lead,
//       });
//     } else {
//       return res.status(200).json({
//         success: true,
//         message: "Email could not be sent, but lead has been stored.",
//         lead,
//       });
//     }
//   } catch (error) {
//     // console.error("Error storing lead or sending email:", error.message)
//     return next(new ErrorHandler("Something went wrong", 400));
//   }
// });

// export const sendTestMail = catchAsyncError(async (req, res, next) => {
//   const { subject, text } = req.body;
//   if (!subject) return next(new ErrorHandler("Enter subject", 401));
//   if (!text) return next(new ErrorHandler("Enter text", 401));
//   const REFRESH_TOKEN = process.env.REFRESH_TOKEN;
//   const CLIENT_ID = process.env.CLIENT_ID;
//   const CLIENT_SECRET = process.env.CLIENT_SECRET;
//   const REDIRECT_URI = process.env.REDIRECT_URI;

//   const to = process.env.to;
//   const MY_EMAIL = process.env.to;
//   //EMAIL OPTIONS
//   const from = MY_EMAIL;
//   const { name, email, phoneNumber } = req.body;
//   let { location, requirement } = req.body;
//   if (!location || location.length == 0) location = "Not Mentioned";
//   if (!requirement || location.length == 0) requirement = "Not Mentioned";

//   let ACCESS_TOKEN;
//   try {
//     const oAuth2Client = new google.auth.OAuth2(
//       CLIENT_ID,
//       CLIENT_SECRET,
//       REDIRECT_URI,
//     );
//     oAuth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });
//     ACCESS_TOKEN = await oAuth2Client.getAccessToken();
//   } catch (error) {
//     // console.error("Google OAuth failed:", error.message);
//     ACCESS_TOKEN = null;
//   }

//   try {
//     const lead = await Lead.create({
//       name,
//       email,
//       phoneNumber,
//       location,
//       requirement,
//       origin: "Mail",
//     });

//     if (ACCESS_TOKEN) {
//       const transport = createTransport({
//         service: "gmail",
//         auth: {
//           type: "OAuth2",
//           user: MY_EMAIL,
//           clientId: CLIENT_ID,
//           clientSecret: CLIENT_SECRET,
//           refreshToken: REFRESH_TOKEN,
//           accessToken: ACCESS_TOKEN,
//         },
//         tls: {
//           rejectUnauthorized: true,
//         },
//       });

//       transport.sendMail({
//         from,
//         to: [process.env.ADDITIONAL_EMAIL],
//         subject: `${subject} - ${new Date().getTime()}`,
//         html: text,
//       });
//       res.status(200).json({
//         success: true,
//         message: `Email Send to ${to}`,
//         lead,
//       });
//     } else {
//       return res.status(200).json({
//         success: true,
//         message: "Email could not be sent, but lead has been stored.",
//         lead,
//       });
//     }
//   } catch (error) {
//     // console.error("Error storing lead or sending email:", error.message)
//     return next(new ErrorHandler("Something went wrong", 400));
//   }
// });

export const sendMail = catchAsyncError(async (req, res, next) => {
  const { subject, text, name, email, phoneNumber } = req.body;

  if (!subject) return next(new ErrorHandler("Enter subject", 400));
  if (!text) return next(new ErrorHandler("Enter email content", 400));

  let { location, requirement } = req.body;
  if (!location || location.length == 0) location = "Not Mentioned";
  if (!requirement || location.length == 0) requirement = "Not Mentioned";

  const to = process.env.to;

  if (!to) {
    return next(new ErrorHandler("Recipient email is not configured", 500));
  }

  try {
    // 1. Store lead in database first
    const lead = await Lead.create({
      name,
      email,
      phoneNumber,
      location,
      requirement,
      origin: "Mail",
    });

    // 2. Prepare email
    const mailOptions = {
      from: {
        name: process.env.SMTP_FROM_NAME,
        address: process.env.SMTP_FROM,
      },
      to: [to, process.env.ADDITIONAL_EMAIL],
      subject: `${subject} - ${new Date().getTime()}`,
      html: text,
    };

    // 3. Send email in background (non-blocking)
    transporter
      .sendMail(mailOptions)
      .then((info) => {
        console.log("Email sent successfully:", info.messageId);
      })
      .catch((error) => {
        console.error("Email sending failed:", error.message);
      });

    // 4. Respond immediately without waiting for email
    return res.status(201).json({
      success: true,
      message: "Lead submitted successfully",
      lead,
    });
  } catch (error) {
    console.error("Error storing lead:", error.message);

    return next(new ErrorHandler("Something went wrong", 500));
  }
});
export const sendTestMail = catchAsyncError(async (req, res, next) => {
  const { subject, text, name, email, phoneNumber } = req.body;

  if (!subject) return next(new ErrorHandler("Enter subject", 400));
  if (!text) return next(new ErrorHandler("Enter email content", 400));

  let { location, requirement } = req.body;
  if (!location || location.length == 0) location = "Not Mentioned";
  if (!requirement || location.length == 0) requirement = "Not Mentioned";

  const to = process.env.to;

  if (!to) {
    return next(new ErrorHandler("Recipient email is not configured", 500));
  }

  try {
    // 1. Store lead in database first
    const lead = await Lead.create({
      name,
      email,
      phoneNumber,
      location,
      requirement,
      origin: "Mail",
    });

    // 2. Prepare email
    const mailOptions = {
      from: {
        name: process.env.SMTP_FROM_NAME,
        address: process.env.SMTP_FROM,
      },
      to: [process.env.ADDITIONAL_EMAIL],
      subject: `${subject} - ${new Date().getTime()}`,
      html: text,
    };

    // 3. Send email in background (non-blocking)
    transporter
      .sendMail(mailOptions)
      .then((info) => {
        console.log("Email sent successfully:", info.messageId);
      })
      .catch((error) => {
        console.error("Email sending failed:", error.message);
      });

    // 4. Respond immediately without waiting for email
    return res.status(201).json({
      success: true,
      message: "Lead submitted successfully",
      lead,
    });
  } catch (error) {
    console.error("Error storing lead:", error.message);

    return next(new ErrorHandler("Something went wrong", 500));
  }
});

export const sendMail2 = catchAsyncError(async (req, res, next) => {
  const { subject, text } = req.body;
  if (!subject) return next(new ErrorHandler("Enter subject", 401));
  if (!text) return next(new ErrorHandler("Enter text", 401));
  const to = process.env.user;
  let { location, requirement } = req.body;
  if (!location || location.length == 0) location = "Not Mentioned";
  if (!requirement || location.length == 0) requirement = "Not Mentioned";

  const updatedSubject = `${subject} - ${new Date().getTime()}`;

  sendEmailToVision(to, updatedSubject, text);
  res.status(200).json({
    success: true,
    message: `Email Send to ${to}`,
  });
});

export const sendOnboardingEmail = catchAsyncError(async (req, res, next) => {
  const { subject, text, email, phoneNumber, name, location } = req.body;
  if (!subject) return next(new ErrorHandler("Enter subject", 401));
  if (!text) return next(new ErrorHandler("Enter text", 401));
  let { requirement } = req.body;
  if (!requirement || location.length == 0) requirement = "Not Mentioned";
  const to = process.env.to;
  try {
    // 1. Store lead in database first
    const lead = await Lead.create({
      name,
      email,
      phoneNumber,
      location,
      requirement,
      origin: "Mail",
    });

    // 2. Prepare email
    const mailOptions = {
      from: {
        name: process.env.SMTP_FROM_NAME,
        address: process.env.SMTP_FROM,
      },
      to: [to, process.env.ADDITIONAL_EMAIL],
      subject: `${subject} - ${new Date().getTime()}`,
      html: text,
    };

    // 3. Send email in background (non-blocking)
    transporter
      .sendMail(mailOptions)
      .then((info) => {
        console.log("Email sent successfully:", info.messageId);
      })
      .catch((error) => {
        console.error("Email sending failed:", error.message);
      });

    // 4. Respond immediately without waiting for email
    return res.status(201).json({
      success: true,
      message: "Lead submitted successfully",
      lead,
    });
  } catch (error) {
    console.error("Error storing lead:", error.message);

    return next(new ErrorHandler("Something went wrong", 500));
  }
});

export const getStateInfoFromSlug = catchAsyncError(async (req, res, next) => {
  const slug = req.params.stateSlug;

  if (!slug) return next(new ErrorHandler("Please provide slug !", 404));

  const state = await State.findOne({ slug });

  if (!state) return next(new ErrorHandler("No State Found !", 404));

  res.status(200).json({
    success: true,
    message: "State Info Fetched Successfully !",
    state,
  });
});

export const getCityInfoFromSlug = catchAsyncError(async (req, res, next) => {
  const { stateSlug, citySlug } = req.params;

  if (!stateSlug || !citySlug)
    return next(new ErrorHandler("Please provide both slug !", 404));

  const state = await State.findOne({ slug: stateSlug.toLowerCase() });
  if (!state) return next(new ErrorHandler("State Not Found !", 404));

  const city = await City.findOne({
    slug: citySlug.toLowerCase(),
    stateId: state._id,
  }).populate("stateId", "name");
  if (!city) return next(new ErrorHandler("City Not Found !", 404));

  res.status(200).json({
    success: true,
    message: "City Info Fetched Successfully !",
    city,
  });
});
export const getLocationInfoFromSlug = catchAsyncError(
  async (req, res, next) => {
    const { stateSlug, citySlug, locationSlug } = req.params;

    if (!stateSlug || !citySlug || !locationSlug)
      return next(new ErrorHandler("Please provide both slug !", 404));

    const state = await State.findOne({ slug: stateSlug.toLowerCase() });
    if (!state) return next(new ErrorHandler("State Not Found !", 404));

    const city = await City.findOne({
      slug: citySlug.toLowerCase(),
      stateId: state._id,
    }).populate("stateId", "name");
    if (!city) return next(new ErrorHandler("City Not Found !", 404));

    const location = await Location.findOne({
      slug: locationSlug.toLowerCase(),
      cityId: city._id,
    }).populate("cityId", "name");
    if (!location) return next(new ErrorHandler("Location Not Found !", 404));

    res.status(200).json({
      success: true,
      message: "Location Info Fetched Successfully !",
      location,
    });
  },
);

export const getSimilarStates = catchAsyncError(async (req, res, next) => {
  const { stateId } = req.params;

  const similarStates = await State.find({ _id: { $ne: stateId } })
    .sort({
      rating: -1,
    })
    .limit(10);

  res.status(200).json({
    success: true,
    message: "Similar States Fetched Successfully",
    count: similarStates.length,
    similarStates,
  });
});
export const getSimilarCities = catchAsyncError(async (req, res, next) => {
  const { stateId, cityId } = req.params;
  if (!stateId) return next(new ErrorHandler("Please provide State ID !", 404));
  if (!cityId) return next(new ErrorHandler("Please provide City ID !", 404));

  const similarCities = await City.find({
    stateId,
    _id: { $ne: cityId },
  }).populate("stateId", "name");

  res.status(200).json({
    success: true,
    message: "Similar Cities Fetched Successfully",
    count: similarCities.length,
    similarCities,
  });
});

export const getSimilarLocations = catchAsyncError(async (req, res, next) => {
  const { cityId, locationId } = req.params;
  if (!cityId) return next(new ErrorHandler("Please provide City ID !", 404));
  if (!locationId)
    return next(new ErrorHandler("Please provide Location ID !", 404));

  const similarLocations = await Location.find({
    cityId,
    _id: { $ne: locationId },
  }).populate("cityId", "name");

  res.status(200).json({
    success: true,
    message: "Similar Locations Fetched Successfully",
    count: similarLocations.length,
    similarLocations,
  });
});

export const getCitiesWithInState = catchAsyncError(async (req, res, next) => {
  const { stateId } = req.params;

  if (!stateId) return next(new ErrorHandler("Please provide State ID !", 404));

  const cities = await City.find({ stateId }).sort({
    rating: -1,
  });

  res.status(200).json({
    success: true,
    message: "Cities Fetched Successfully",
    count: cities.length,
    cities,
  });
});
export const getLocationsWithInCity = catchAsyncError(
  async (req, res, next) => {
    const { cityId } = req.params;

    if (!cityId) return next(new ErrorHandler("Please provide City ID !", 404));

    const locations = await Location.find({ cityId }).sort({
      rating: -1,
    });

    res.status(200).json({
      success: true,
      message: "Locations Fetched Successfully",
      count: locations.length,
      locations,
    });
  },
);

export const getTrendingCities = catchAsyncError(async (req, res, next) => {
  const cities = await City.find({})
    .populate("stateId", "name slug")
    .sort({ rating: -1 })
    .limit(10);

  res.status(200).json({
    message: "Trending Cities Fetched Successfully !",
    count: cities.length,
    cities,
  });
});
export const getTrendingStates = catchAsyncError(async (req, res, next) => {
  const states = await State.find({}).sort({ rating: -1 }).limit(10);

  res.status(200).json({
    message: "Trending States Fetched Successfully !",
    count: states.length,
    states,
  });
});

export const salesLogin = catchAsyncError(async (req, res, next) => {
  const { email, password } = req.body;
  if (!email) return next(new ErrorHandler("Please provide email", 400));
  if (!password) return next(new ErrorHandler("Please provide password", 400));
  const user = await User.findOne({ email }).select("+password");
  if (!user) return next(new ErrorHandler("Invalid email or password", 401));
  if (user.role !== "sales")
    return next(new ErrorHandler("Invalid email or password", 401));
  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) return next(new ErrorHandler("Invalid email or password", 401));

  if (!user.isActive)
    return next(
      new ErrorHandler("Your account is deactived. Contact Admin!", 401),
    );

  sendJWTToken(res, user, `Welcome Back ${user.name}`, 200);
});
