# Script Improvements for Autofilling Multiple Trekker Details

## Problem Statement

The original script was only filling details for one trekker and then stopping. Users had to manually click the "Add Visitor" button to add more trekkers.

## Root Causes Identified

1. **Insufficient Wait Time**: After clicking "Add Visitors" button, the script only waited up to 5 seconds for new form fields to appear.
2. **Single Click Attempt**: If the button click failed the first time, there was no retry mechanism.
3. **No Visibility Checks**: The button might not be visible on screen when clicked.
4. **Missing DOM Renders**: New fields might need time to render after the button click before the script tries to interact with them.

## Solutions Implemented

### 1. **Extracted Button Click Logic into Reusable Function**

- Created `clickAddVisitorButton()` function to encapsulate all the button-finding and clicking logic
- This makes the code more maintainable and easier to modify

### 2. **Added Pre-Click Scroll**

- Before clicking the "Add Visitors" button, the script now scrolls to the bottom of the page
- Ensures the button is visible and clickable
- Small 500ms wait after scrolling to let the page settle

### 3. **Implemented Retry Logic**

- Button click attempts up to 3 times (instead of just once)
- 1 second delay between retry attempts
- Better error reporting if all attempts fail

### 4. **Extended Wait Time for New Fields**

- Increased wait time from 5 seconds to 8 seconds
- Changed polling from 10 attempts to 16 attempts (500ms each)
- Gives dynamic form rendering more time to complete

### 5. **Post-Click Scroll and Wait**

- After successful button click, adds 1 second delay for DOM to start rendering
- Scrolls down halfway through the screen to make new fields visible
- Allows the browser to properly render new form elements

### 6. **Enhanced Logging**

- Better console messages showing current field count vs. expected count
- Displays each polling attempt with clear progress
- Shows if button clicks are retrying and why
- Reports final status: whether new fields appeared successfully or timed out

## Technical Details

### Key Functions Modified

- `clickAddVisitorButton()` - NEW FUNCTION: Handles finding and clicking the "Add Visitors" button with scroll visibility checks
- Main loop iteration logic - Enhanced with retry attempts, better timing, and improved logging

### Timing Improvements

| Aspect                  | Before    | After               |
| ----------------------- | --------- | ------------------- |
| Max wait for new fields | 5 seconds | 8 seconds           |
| Button click attempts   | 1         | 3                   |
| Pre-click handling      | None      | Scroll + wait       |
| Post-click handling     | None      | Scroll + 1sec delay |

## How It Works Now

```
For each trekker (except the last):
  1. Fill in all details (name, age, gender, ID type, ID number, mobile)
  2. Check if enough form fields exist for next trekker
  3. If not:
     a. Scroll to bottom of page
     b. Click "Add Visitors" button (retry up to 3 times if needed)
     c. Wait up to 8 seconds for new fields to appear
     d. Continue to next trekker once fields appear
  4. If yes:
     a. Proceed directly to next trekker
```

## Expected Behavior

After these improvements:

- **All trekkers should be filled automatically** without requiring manual "Add Visitor" button clicks
- Better visibility into what's happening via enhanced console output
- More robust handling of page rendering delays
- Graceful fallback messages if something goes wrong

## Troubleshooting

If the script still doesn't work:

1. **Check the HTML structure**: The "Add Visitors" button text or location might be different
2. **Check timing**: If your page takes longer to render, you might need to increase the wait time further
3. **Check console output**: Look for specific error messages that indicate which step is failing
4. **Manual bypass**: If automatic clicking still fails, you'll see a clear message to click it manually

## Testing Recommendations

1. Run with the current booking-config.json (has 2 trekkers)
2. Monitor the browser and console output
3. Verify that all trekker fields populate without manual intervention
4. If you have 3+ trekkers, test with a larger config to ensure the logic scales
