# Aranya Vihaara Trek Booking Automation

This project contains a Node.js Puppeteer script designed to automate the repetitive tasks of booking trekking tickets on the official Karnataka Forest Department portal: [Aranya Vihaara](https://aranyavihaara.karnataka.gov.in/).

Because the portal uses OTP verification and online payment gateways, this script runs in **interactive hybrid mode**:
1. It opens the browser and lets you log in via OTP.
2. It navigates and selects the district and trek you want.
3. It pauses for you to verify date/slot availability.
4. It **automatically fills in all trekker details** (names, age, gender, ID cards, and uploads soft copy ID proofs) from a config file.
5. It pauses at the checkout page so you can safely and manually complete the payment.

---

## Prerequisites

- [Node.js](https://nodejs.org/) installed on your machine.

---

## Setup & Configuration

1. **Configure Booking Details:**
   Edit the [booking-config.json](file:///home/himanshu/projects/tripPuppetier/booking-config.json) file with your target trek details and trekker list.

   ```json
   {
     "districtName": "Kodagu",
     "trekName": "Brahmagiri",
     "date": "2026-07-15",
     "slotName": "Morning",
     "trekkers": [
       {
         "name": "John Doe",
         "age": 28,
         "gender": "Male",
         "idType": "Aadhaar",
         "idNumber": "1234 5678 9012",
         "idFile": "/home/user/documents/john_aadhar.pdf"
       }
     ]
   }
   ```

2. **Soft Copy ID Uploads (Optional):**
   If you have PDF/image files of ID proofs, specify their absolute path or relative path in the `"idFile"` property. The script will automatically select and upload them for each participant. If not needed, leave it empty: `""`.

---

## Running the Automation

Run the script using:

```bash
node book.js
```

Follow the prompts in your terminal:
1. Log in on the browser window using your mobile number and OTP.
2. Press `[ENTER]` in the terminal.
3. Choose the date and slot in the browser, navigate to the Trekker Details form.
4. Press `[ENTER]` in the terminal to autofill all traveler details and upload ID proofs.
5. Review the form, click **Submit**, and manually complete the payment.
