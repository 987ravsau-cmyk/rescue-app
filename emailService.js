import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS
    }
});

async function sendSignupEmail(to, name) {
    return transporter.sendMail({
        from: `"FoodRescue" <${process.env.MAIL_USER}>`,
        to,
        subject: "Welcome to FoodRescue",
        text: `Hello ${name}, your FoodRescue account has been created successfully!`,
        html: `
            <h2>Hello ${name},</h2>
            <p>Your FoodRescue account has been created successfully 🎉</p>
            <p>You can now login anytime.</p>
        `
    });
}

export { sendSignupEmail };