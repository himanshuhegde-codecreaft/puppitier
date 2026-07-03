const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");
const readline = require("readline");

// Setup readline interface for user interaction in terminal
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const question = (query) =>
  new Promise((resolve) => rl.question(query, resolve));

async function main() {
  console.log("=====================================================");
  console.log("   Aranya Vihaara (Karnataka Eco-Tourism) Booking    ");
  console.log("=====================================================");

  // 1. Load config
  const configPath = path.join(__dirname, "booking-config.json");
  if (!fs.existsSync(configPath)) {
    console.error(`Error: Configuration file not found at ${configPath}`);
    process.exit(1);
  }

  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch (err) {
    console.error("Error parsing booking-config.json:", err.message);
    process.exit(1);
  }

  console.log(
    `Loaded config for: ${config.trekName} in ${config.districtName}`,
  );
  console.log(`Number of trekkers: ${config.trekkers.length}`);

  // Validate trekker file paths if provided
  for (let i = 0; i < config.trekkers.length; i++) {
    const trekker = config.trekkers[i];
    if (trekker.idFile) {
      const absoluteIdPath = path.isAbsolute(trekker.idFile)
        ? trekker.idFile
        : path.resolve(__dirname, trekker.idFile);
      if (!fs.existsSync(absoluteIdPath)) {
        console.warn(
          `Warning: ID proof file not found for ${trekker.name} at: ${absoluteIdPath}`,
        );
      } else {
        trekker.idFile = absoluteIdPath; // update to absolute path for puppeteer
      }
    }
  }

  // 2. Launch Puppeteer Browser
  console.log("\nLaunching browser...");
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: ["--start-maximized", "--disable-web-security"],
  });

  const [page] = await browser.pages();

  try {
    // 3. Go to login page
    console.log("Navigating to login page...");
    await page.goto("https://aranyavihaara.karnataka.gov.in/login", {
      waitUntil: "load",
      timeout: 60000,
    });
    const email = config.email;
    const password = config.password;

    await page.waitForSelector("a.btn-customprofile");

    await page.evaluate(() => {
      const btn = [...document.querySelectorAll("a.btn-customprofile")].find(
        (a) => a.textContent.trim() === "English",
      );

      if (btn) btn.click();
    });

    await page.waitForNavigation({ waitUntil: "networkidle2" });

    // Email
    await page.waitForSelector("#email", { visible: true });

    await page.click("#email", { clickCount: 3 });
    await page.keyboard.press("Backspace");
    await page.type("#email", email, { delay: 30 });

    // Password
    await page.waitForSelector("#password", { visible: true });

    await page.click("#password", { clickCount: 3 });
    await page.keyboard.press("Backspace");
    await page.type("#password", password, { delay: 30 });

    console.log("✓ Email and password filled.");

    console.log("\n-----------------------------------------------------");
    console.log("ACTION REQUIRED:");
    console.log(
      "1. In the browser window, enter your Mobile Number and click Get OTP.",
    );
    console.log("2. Enter the OTP to log in successfully.");
    console.log("3. Once you see the dashboard or homepage and are logged in,");
    console.log("   return to this terminal and press [ENTER] to continue.");
    console.log("-----------------------------------------------------");

    await question("Press [ENTER] once you are logged in successfully: ");

    // 4. Navigate to Homepage Booking Section
    console.log("\nChecking booking section...");
    const currentUrl = page.url();
    if (!currentUrl.includes("aranyavihaara.karnataka.gov.in")) {
      console.log("Not on the booking portal. Navigating to homepage...");
      await page.goto("https://aranyavihaara.karnataka.gov.in/", {
        waitUntil: "networkidle2",
      });
    }

    // Scroll to booking section to make it visible
    await page.evaluate(() => {
      const bookingSection =
        document.getElementById("booking-section") ||
        document.querySelector("section");
      if (bookingSection) {
        bookingSection.scrollIntoView({ behavior: "smooth" });
      }
    });

    // Wait for district dropdown
    console.log("Waiting for District and Trek selectors to load...");
    await page.waitForSelector("#district", { visible: true, timeout: 10000 });

    // Select District
    console.log(`Selecting District: "${config.districtName}"...`);
    const districtSelected = await page.evaluate((targetDistrict) => {
      const select = document.getElementById("district");
      if (!select) return false;
      const options = Array.from(select.options);
      const match = options.find((opt) =>
        opt.text
          .trim()
          .toLowerCase()
          .includes(targetDistrict.trim().toLowerCase()),
      );
      if (match) {
        select.value = match.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
      return false;
    }, config.districtName);

    if (!districtSelected) {
      console.warn(
        `Could not find district option containing "${config.districtName}". Please select it manually.`,
      );
    }

    // Wait for trek dropdown to update
    console.log("Waiting for Trek dropdown to update...");
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Select Trek
    console.log(`Selecting Trek: "${config.trekName}"...`);
    const trekSelected = await page.evaluate((targetTrek) => {
      const select = document.getElementById("trek");
      if (!select) return false;
      const options = Array.from(select.options);
      const match = options.find((opt) =>
        opt.text.trim().toLowerCase().includes(targetTrek.trim().toLowerCase()),
      );
      if (match) {
        select.value = match.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
      return false;
    }, config.trekName);

    if (!trekSelected) {
      console.warn(
        `Could not find trek option containing "${config.trekName}". Please select it manually.`,
      );
    }
    const [year, month, day] = config.date.split("-");
    const formattedDate = `${day}-${month}-${year}`;

    await page.evaluate((date) => {
      const input = document.querySelector("#check_in");

      input.removeAttribute("readonly");
      input.value = date;

      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      input.dispatchEvent(new Event("blur", { bubbles: true }));
    }, formattedDate);

    console.log("\n-----------------------------------------------------");
    console.log("ACTION REQUIRED (DATE & SLOT SELECTION):");
    console.log(`1. In the browser, verify/select the date: ${config.date}`);
    console.log(`2. Select the slot: ${config.slotName}`);
    console.log(
      "3. Proceed to the next step where the Trekker/Passenger Details form is loaded.",
    );
    console.log("4. Once you are on the Trekker Details form page,");
    console.log(
      "   return to this terminal and press [ENTER] to autofill the details.",
    );
    console.log("-----------------------------------------------------");

    await question("Press [ENTER] once you are on the Trekker Details form: ");

    // 5. Select Trekker Count (if select/input exists)
    console.log("\nChecking for trekker count select/input fields...");
    await page.evaluate(async (count) => {
      // Try standard select/input count fields first
      const countSelect = document.querySelector(
        'select[name*="trekker_count"], select[name*="no_of_trekker"], select[name*="count"], select[name*="member"], select[name*="people"], select[id*="count"], select[id*="member"]',
      );
      if (countSelect) {
        const options = Array.from(countSelect.options);
        const matched = options.find(
          (o) => parseInt(o.value) === count || o.text.includes(String(count)),
        );
        if (matched) {
          countSelect.value = matched.value;
          countSelect.dispatchEvent(new Event("change", { bubbles: true }));
        }
      } else {
        const countInput = document.querySelector(
          'input[type="number"][name*="count"], input[type="number"][name*="trekker"], input[type="number"][id*="count"]',
        );
        if (countInput) {
          countInput.value = count;
          countInput.dispatchEvent(new Event("input", { bubbles: true }));
          countInput.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    }, config.trekkers.length);

    // Wait a moment for any dynamic rendering from the select/input count
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // 6. Autofill Trekker details sequentially
    console.log("\nAutofilling trekker details sequentially...");

    // Helper function inside Puppeteer context to count visible name inputs
    const getNameInputsCount = async () => {
      return await page.evaluate(() => {
        const inputs = Array.from(document.querySelectorAll("input"));
        return inputs.filter((input) => {
          if (
            input.type === "file" ||
            input.type === "checkbox" ||
            input.type === "radio" ||
            input.type === "button" ||
            input.type === "submit"
          ) {
            return false;
          }
          const nameAttr = (input.name || "").toLowerCase();
          const idAttr = (input.id || "").toLowerCase();
          const placeholderAttr = (input.placeholder || "").toLowerCase();

          let labelText = "";
          if (input.id) {
            const label = document.querySelector(`label[for="${input.id}"]`);
            if (label) labelText = label.textContent.toLowerCase();
          }
          const parentText = input.parentElement
            ? input.parentElement.textContent.toLowerCase()
            : "";
          const searchStr = `${nameAttr} ${idAttr} ${placeholderAttr} ${labelText} ${parentText}`;

          // Helper to check word match
          const words = searchStr.split(/[^a-zA-Z0-9\u0C80-\u0CFF]+/);
          return (
            words.includes("name") ||
            words.includes("fullname") ||
            words.includes("firstname") ||
            words.includes("lastname") ||
            searchStr.includes("ಹೆಸರು")
          );
        }).length;
      });
    };

    // Helper function to click "Add Visitor" button
    const clickAddVisitorButton = async () => {
      // Scroll to bottom of form to ensure add button is visible
      await page.evaluate(() => {
        window.scrollBy(0, window.innerHeight);
      });

      // Wait a moment for the page to settle
      await new Promise((resolve) => setTimeout(resolve, 500));

      return await page.evaluate(() => {
        console.log("Attempting to click '+ Add Visitors' button...");
        // First, try to find the button by ID (most reliable)
        let button = document.getElementById("addVisitorButton");

        if (button) {
          console.log("Found button by ID: addVisitorButton");
          try {
            button.scrollIntoView({ behavior: "auto", block: "center" });
          } catch (e) {}

          const tryClick = (el) => {
            try {
              el.click();
              return true;
            } catch (e) {
              console.log("Direct click failed, trying mouse events");
            }
            try {
              el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
              el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
              el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
              return true;
            } catch (e) {
              console.log("Mouse events failed");
            }
            return false;
          };

          if (tryClick(button)) {
            console.log("Successfully clicked addVisitorButton");
            return true;
          }
        }

        // Fallback: search by text if ID not found
        console.log("Button with ID not found, searching by text...");
        const keywords = [
          "add visitor",
          "add visitors",
          "add trekker",
          "add traveler",
          "add traveller",
          "add person",
          "add another",
          "add participant",
          "add more",
          "+ add",
          "add new",
          "add",
        ];
        const selector =
          'button, a, div, span, input[type="button"], input[type="submit"], label, [role="button"]';
        const candidates = Array.from(document.querySelectorAll(selector));

        const isMatch = (el) => {
          const text = (el.textContent || el.innerText || "")
            .trim()
            .toLowerCase();
          const title = (
            (el.getAttribute && (el.getAttribute("title") || "")) ||
            ""
          ).toLowerCase();
          const aria = (
            (el.getAttribute && (el.getAttribute("aria-label") || "")) ||
            ""
          ).toLowerCase();
          const combined = `${text} ${title} ${aria}`.trim();
          if (!combined) return false;
          if (keywords.some((k) => combined.includes(k))) return true;
          // also accept patterns like "+" with nearby add text
          if (combined.includes("+") && combined.includes("add")) return true;
          return false;
        };

        const match = candidates.find(isMatch);
        if (!match) {
          console.log("Could not find button by text either");
          return false;
        }

        try {
          match.scrollIntoView({ behavior: "auto", block: "center" });
        } catch (e) {}

        const tryClick = (el) => {
          try {
            el.click();
            return true;
          } catch (e) {}
          try {
            el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
            el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
            el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
            return true;
          } catch (e) {}
          return false;
        };

        if (tryClick(match)) {
          console.log("Successfully clicked button by text match");
          return true;
        }
        

        // fallback: try clicking closest clickable ancestor
        const parentBtn = match.closest('button, a, [role="button"]');
        if (parentBtn && tryClick(parentBtn)) {
          console.log("Successfully clicked parent button");
          return true;
        }

        console.log("All click attempts failed");
        return false;
      });
      await page.click("#addVisitorButton");

      await new Promise((resolve) => setTimeout(resolve, 1000));

      const html = await page.$eval("#formRow2", (el) => el.outerHTML);
      console.log(html);
    };

    // for (let i = 0; i < config.trekkers.length; i++) {
    //   console.log(
    //     `\n📝 Filling details for Trekker ${i + 1} (${config.trekkers[i].name})...`,
    //   );

    //   const fillResult = await page.evaluate(
    //     (index, trekker, contactMobile) => {
    //       const inputs = Array.from(document.querySelectorAll("input, select"));

    //       const nameInputs = [];
    //       const ageInputs = [];
    //       const genderSelects = [];
    //       const idTypeSelects = [];
    //       const idNumberInputs = [];
    //       const mobileInputs = [];

    //       const hasWord = (searchStr, word) => {
    //         const words = searchStr.split(/[^a-zA-Z0-9\u0C80-\u0CFF]+/);
    //         return words.includes(word.toLowerCase());
    //       };

    //       for (const input of inputs) {
    //         const nameAttr = (input.name || "").toLowerCase();
    //         const idAttr = (input.id || "").toLowerCase();
    //         const placeholderAttr = (input.placeholder || "").toLowerCase();
    //         const type = (input.type || "").toLowerCase();

    //         let labelText = "";
    //         if (input.id) {
    //           const label = document.querySelector(`label[for="${input.id}"]`);
    //           if (label) labelText = label.textContent.toLowerCase();
    //         }
    //         const parentText = input.parentElement
    //           ? input.parentElement.textContent.toLowerCase()
    //           : "";
    //         const searchStr = `${nameAttr} ${idAttr} ${placeholderAttr} ${labelText} ${parentText}`;

    //         if (
    //           type === "file" ||
    //           type === "checkbox" ||
    //           type === "radio" ||
    //           type === "button" ||
    //           type === "submit"
    //         ) {
    //           continue;
    //         }

    //         if (
    //           hasWord(searchStr, "mobile") ||
    //           hasWord(searchStr, "phone") ||
    //           hasWord(searchStr, "contact") ||
    //           hasWord(searchStr, "telephone") ||
    //           searchStr.includes("ಮೊಬೈಲ್") ||
    //           searchStr.includes("ಸಂಪರ್ಕ")
    //         ) {
    //           mobileInputs.push(input);
    //           continue;
    //         }

    //         if (input.tagName === "SELECT") {
    //           if (
    //             hasWord(searchStr, "gender") ||
    //             hasWord(searchStr, "sex") ||
    //             searchStr.includes("ಲಿಂಗ")
    //           ) {
    //             genderSelects.push(input);
    //           } else if (
    //             hasWord(searchStr, "id") ||
    //             hasWord(searchStr, "proof") ||
    //             hasWord(searchStr, "document") ||
    //             searchStr.includes("ಡಾಕ್ಯುಮೆಂಟ್") ||
    //             searchStr.includes("ಗುರುತಿನ")
    //           ) {
    //             idTypeSelects.push(input);
    //           }
    //         } else {
    //           if (
    //             type === "number" ||
    //             hasWord(searchStr, "age") ||
    //             searchStr.includes("ವಯಸ್ಸು")
    //           ) {
    //             ageInputs.push(input);
    //           } else if (
    //             hasWord(searchStr, "name") ||
    //             hasWord(searchStr, "fullname") ||
    //             hasWord(searchStr, "firstname") ||
    //             hasWord(searchStr, "lastname") ||
    //             searchStr.includes("ಹೆಸರು")
    //           ) {
    //             nameInputs.push(input);
    //           } else if (
    //             hasWord(searchStr, "number") ||
    //             hasWord(searchStr, "no") ||
    //             hasWord(searchStr, "card") ||
    //             hasWord(searchStr, "idno") ||
    //             hasWord(searchStr, "idnumber") ||
    //             searchStr.includes("ಸಂಖ್ಯೆ")
    //           ) {
    //             idNumberInputs.push(input);
    //           }
    //         }
    //       }

    //       const stat = { index, name: trekker.name, fields: {} };

    //       // Fill Name
    //       if (nameInputs[index]) {
    //         nameInputs[index].value = trekker.name;
    //         nameInputs[index].dispatchEvent(
    //           new Event("input", { bubbles: true }),
    //         );
    //         nameInputs[index].dispatchEvent(
    //           new Event("change", { bubbles: true }),
    //         );
    //         stat.fields.name = "filled";
    //       } else {
    //         stat.fields.name = "missing_input";
    //       }

    //       // Fill Age
    //       if (ageInputs[index]) {
    //         ageInputs[index].value = trekker.age;
    //         ageInputs[index].dispatchEvent(
    //           new Event("input", { bubbles: true }),
    //         );
    //         ageInputs[index].dispatchEvent(
    //           new Event("change", { bubbles: true }),
    //         );
    //         stat.fields.age = "filled";
    //       } else {
    //         stat.fields.age = "missing_input";
    //       }

    //       // Select Gender
    //       if (genderSelects[index]) {
    //         const options = Array.from(genderSelects[index].options);
    //         const matched = options.find((o) =>
    //           o.text.toLowerCase().includes(trekker.gender.toLowerCase()),
    //         );
    //         if (matched) {
    //           genderSelects[index].value = matched.value;
    //         } else {
    //           const validOpt = options.find((o) => o.value);
    //           if (validOpt) genderSelects[index].value = validOpt.value;
    //         }
    //         genderSelects[index].dispatchEvent(
    //           new Event("change", { bubbles: true }),
    //         );
    //         stat.fields.gender = "filled";
    //       } else {
    //         stat.fields.gender = "missing_input";
    //       }

    //       // Select ID Type
    //       if (idTypeSelects[index]) {
    //         const options = Array.from(idTypeSelects[index].options);
    //         const matched = options.find(
    //           (o) =>
    //             o.text.toLowerCase().includes(trekker.idType.toLowerCase()) ||
    //             trekker.idType.toLowerCase().includes(o.text.toLowerCase()),
    //         );
    //         if (matched) {
    //           idTypeSelects[index].value = matched.value;
    //         } else {
    //           const validOpt = options.find((o) => o.value);
    //           if (validOpt) idTypeSelects[index].value = validOpt.value;
    //         }
    //         idTypeSelects[index].dispatchEvent(
    //           new Event("change", { bubbles: true }),
    //         );
    //         stat.fields.idType = "filled";
    //       } else {
    //         stat.fields.idType = "missing_input";
    //       }

    //       // Fill ID Number
    //       if (idNumberInputs[index]) {
    //         idNumberInputs[index].value = trekker.idNumber;
    //         idNumberInputs[index].dispatchEvent(
    //           new Event("input", { bubbles: true }),
    //         );
    //         idNumberInputs[index].dispatchEvent(
    //           new Event("change", { bubbles: true }),
    //         );
    //         stat.fields.idNumber = "filled";
    //       } else {
    //         stat.fields.idNumber = "missing_input";
    //       }

    //       // Fill Mobile Number
    //       if (mobileInputs[index]) {
    //         const mobVal =
    //           trekker.mobile ||
    //           trekker.mobileNumber ||
    //           trekker.phone ||
    //           contactMobile ||
    //           "";
    //         if (mobVal) {
    //           mobileInputs[index].value = mobVal;
    //           mobileInputs[index].dispatchEvent(
    //             new Event("input", { bubbles: true }),
    //           );
    //           mobileInputs[index].dispatchEvent(
    //             new Event("change", { bubbles: true }),
    //           );
    //           stat.fields.mobile = "filled";
    //         } else {
    //           stat.fields.mobile = "missing_value_in_config";
    //         }
    //       }

    //       return stat;
    //     },
    //     i,
    //     config.trekkers[i],
    //     config.mobile || config.contactMobile || config.mobileNumber,
    //   );

    //   console.log(
    //     `- Trekker ${i + 1} (${fillResult.name}):`,
    //     fillResult.fields,
    //   );

    //   // If we have more visitors to add, make sure the fields for the next visitor exist
    //   if (i < config.trekkers.length - 1) {
    //     let currentCount = await getNameInputsCount();
    //     console.log(
    //       `Current name input fields: ${currentCount}, Expected: ${i + 2}`,
    //     );

    //     if (currentCount < i + 2) {
    //       console.log(`Clicking "+ Add Visitors" to add Trekker ${i + 2}...`);

    //       // Try clicking the button with retries
    //       let clickAttempts = 0;
    //       let clicked = false;

    //       while (!clicked && clickAttempts < 3) {
    //         console.log(
    //           `\nAttempt ${clickAttempts + 1}/3: Clicking "+ Add Visitors" button...`,
    //         );
    //         clicked = await clickAddVisitorButton();
    //         if (!clicked) {
    //           clickAttempts++;
    //           console.log(
    //             `❌ Click attempt ${clickAttempts} failed. Retrying in 1 second...`,
    //           );
    //           await new Promise((resolve) => setTimeout(resolve, 1000));
    //         } else {
    //           console.log("✓ Button clicked successfully!");
    //         }
    //       }

    //       if (clicked) {
    //         console.log("✓ Button clicked successfully!");
    //         // Small delay to let the page start rendering new fields
    //         await new Promise((resolve) => setTimeout(resolve, 1000));
    //         // Scroll down to see the new fields
    //         await page.evaluate(() => {
    //           window.scrollBy(0, window.innerHeight / 2);
    //         });
    //         // Wait for the new fields to appear with extended timeout (up to 8 seconds)
    //         let attempts = 0;
    //         let newFieldsAppeared = false;

    //         while (attempts < 16 && !newFieldsAppeared) {
    //           await new Promise((resolve) => setTimeout(resolve, 500));
    //           currentCount = await getNameInputsCount();
    //           if (attempts % 2 === 0) {
    //             // Log every other attempt to avoid too much noise
    //             console.log(
    //               `  ⏳ Waiting for new fields... Current: ${currentCount}, Expected: ${i + 2} (${attempts + 1}/16)`,
    //             );
    //           }

    //           if (currentCount >= i + 2) {
    //             newFieldsAppeared = true;
    //             console.log(
    //               `✓ New fields appeared! Total name inputs: ${currentCount}`,
    //             );
    //           }
    //           attempts++;
    //         }

    //         if (!newFieldsAppeared) {
    //           console.warn(
    //             `⚠️  New fields did not appear within 8 seconds. Current: ${currentCount}, Expected: ${i + 2}. Continuing anyway...`,
    //           );
    //         }
    //       } else {
    //         console.warn(
    //           `❌ Could not click "+ Add Visitors" button after 3 attempts. Manual intervention may be needed.`,
    //         );
    //       }
    //     } else {
    //       console.log(
    //         `Sufficient fields exist. No need to click "Add Visitors" button.`,
    //       );
    //     }
    //   }
    // }

    // Auto-check declaration/terms checkbox
   for (let i = 0; i < config.trekkers.length; i++) {
     const trekker = config.trekkers[i];

     console.log(`\n📝 Filling Visitor ${i + 1}: ${trekker.name}`);

     // Add a new visitor form for every visitor except the first
     if (i > 0) {
       await page.click("#addVisitorButton");

       // Wait until the new row appears
       await page.waitForSelector(`#formRow${i + 1}`, {
         visible: true,
         timeout: 10000,
       });

       await new Promise((resolve) => setTimeout(resolve, 500));
     }

     // Visitor 1 is data[0], Visitor 2 is data[2]
     const dataIndex = i === 0 ? 0 : i + 1;

     const rowSelector = i === 0 ? "body" : `#formRow${i + 1}`;

     // ---------- NAME ----------
     const nameSelector = `${rowSelector} input[name="data[${dataIndex}][name]"]`;
     await page.waitForSelector(nameSelector);
     await page.click(nameSelector, { clickCount: 3 });
     await page.type(nameSelector, trekker.name);

     // ---------- GOVT ID TYPE ----------
     const govtTypeSelector = `${rowSelector} select[name="data[${dataIndex}][govt_id_type]"]`;
     await page.select(govtTypeSelector, trekker.idType);

     // ---------- GOVT ID ----------
     const govtIdSelector = `${rowSelector} input[name="data[${dataIndex}][govt_id]"]`;
     await page.click(govtIdSelector, { clickCount: 3 });
     await page.type(govtIdSelector, trekker.idNumber);

     // ---------- AGE ----------
     const ageSelector = `${rowSelector} input[name="data[${dataIndex}][age]"]`;
     await page.click(ageSelector, { clickCount: 3 });
     await page.type(ageSelector, String(trekker.age));

     // ---------- GENDER ----------
     const genderSelector = `${rowSelector} select[name="data[${dataIndex}][gender]"]`;
     await page.select(genderSelector, trekker.gender.toLowerCase());

     // ---------- MOBILE ----------
     const mobileSelector = `${rowSelector} input[name="data[${dataIndex}][mobile_no]"]`;
     await page.click(mobileSelector, { clickCount: 3 });
     await page.type(
       mobileSelector,
       trekker.mobile ||
         trekker.mobileNumber ||
         trekker.phone ||
         config.mobile ||
         config.contactMobile ||
         config.mobileNumber,
     );

     console.log(`✓ Visitor ${i + 1} filled`);
   }
    console.log("Checking declaration/terms checkbox...");
    const termsChecked = await page.evaluate(() => {
      const termsCheckbox = document.querySelector(
        'input[type="checkbox"][name*="terms"], input[type="checkbox"][id*="terms"], input[type="checkbox"][name*="agree"], input[type="checkbox"][id*="agree"], input[type="checkbox"][name*="declaration"]',
      );
      if (termsCheckbox) {
        termsCheckbox.checked = true;
        termsCheckbox.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
      return false;
    });
    console.log(
      `Declaration checkmark: ${termsChecked ? "Checked" : "Not found (please check manually)"}`,
    );

    // 7. Upload ID Proof files
    console.log("\nChecking for file uploads...");
    const fileInputs = await page.$$('input[type="file"]');
    if (fileInputs.length > 0) {
      console.log(`Found ${fileInputs.length} file upload fields.`);
      for (let i = 0; i < config.trekkers.length; i++) {
        const trekker = config.trekkers[i];
        if (trekker.idFile && fileInputs[i]) {
          console.log(
            `Uploading ID proof for ${trekker.name}: ${trekker.idFile}`,
          );
          try {
            await fileInputs[i].uploadFile(trekker.idFile);
            console.log("  Upload successful!");
          } catch (uploadError) {
            console.error(`  Upload failed: ${uploadError.message}`);
          }
        } else if (!trekker.idFile) {
          console.log(
            `  No ID file path specified for ${trekker.name} (skipping upload).`,
          );
        }
      }
    } else {
      console.log("No file upload fields detected.");
    }

    console.log("\n-----------------------------------------------------");
    console.log("Trekker details populated!");
    console.log("1. Please review the details in the browser window.");
    console.log("2. Complete the payment to finalise your booking.");
    console.log(
      "3. The script will remain open so the browser does not close.",
    );
    console.log("-----------------------------------------------------");

    // Keep session active
    await question("Press [ENTER] to exit and close the browser...");
  } catch (error) {
    console.error("\nAn error occurred during automation:", error);
    await question("Press [ENTER] to exit and close the browser...");
  } finally {
    await browser.close();
    rl.close();
  }
}

main();
