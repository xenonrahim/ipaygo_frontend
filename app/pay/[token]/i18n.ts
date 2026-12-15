export type Lang = "en" | "bn";

const STORAGE_KEY = "checkout_lang";

/** Saved choice first, then the browser language, then English. */
export function readLang(): Lang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "bn") return saved;
  } catch {
    // storage can be blocked inside a merchant's iframe
  }
  return navigator.language?.toLowerCase().startsWith("bn") ? "bn" : "en";
}

export function saveLang(lang: Lang) {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // not saved; the choice still applies to this visit
  }
}

/** Keyed by the English text, so API error messages translate through the same lookup. */
const BN: Record<string, string> = {
  bKash: "বিকাশ",
  Nagad: "নগদ",
  Rocket: "রকেট",
  Personal: "পার্সোনাল",
  Merchant: "মার্চেন্ট",
  Agent: "এজেন্ট",
  "the merchant": "মার্চেন্ট",

  "Checkout · {brand}": "চেকআউট · {brand}",
  "Payment successful · {brand}": "পেমেন্ট সফল · {brand}",
  "Payment pending · {brand}": "পেমেন্ট অপেক্ষমাণ · {brand}",
  "Payment failed · {brand}": "পেমেন্ট ব্যর্থ · {brand}",
  "Verifying {amount} · {brand}": "{amount} যাচাই হচ্ছে · {brand}",
  "Pay {amount} · {brand}": "{amount} পেমেন্ট করুন · {brand}",

  "Enter your number": "আপনার নম্বর দিন",
  "Enter the {method} number you will pay from": "যে {method} নম্বর থেকে পেমেন্ট করবেন সেটি লিখুন",
  "Your mobile number": "আপনার মোবাইল নম্বর",
  "Continue to Payment": "পেমেন্টে এগিয়ে যান",
  "Please enter your valid mobile number.": "সঠিক মোবাইল নম্বর লিখুন।",

  "Secure MFS Checkout": "নিরাপদ পেমেন্ট",
  "Test Mode": "টেস্ট মোড",
  "Complete payment within": "পেমেন্ট সম্পন্ন করার সময় বাকি",
  "Loading payment session…": "পেমেন্টের তথ্য লোড হচ্ছে…",
  "Invalid payment link": "পেমেন্ট লিংকটি সঠিক নয়",
  "Payment link is invalid or expired.": "পেমেন্ট লিংকটি সঠিক নয় অথবা মেয়াদ শেষ হয়ে গেছে।",
  "This checkout session does not exist.": "এই পেমেন্টটি খুঁজে পাওয়া যায়নি।",

  "Verifying payment…": "পেমেন্ট যাচাই করা হচ্ছে…",
  "Confirming TrxID {trx} with {brand}. This usually takes a few seconds — please keep this page open.":
    "{brand} আপনার TrxID {trx} যাচাই করছে। সাধারণত কয়েক সেকেন্ড সময় লাগে — অনুগ্রহ করে পেজটি খোলা রাখুন।",
  "Returning…": "ফিরে যাচ্ছে…",
  "Return to {merchant} (keeps pending)": "{merchant}-এ ফিরে যান (পেমেন্ট অপেক্ষমাণ থাকবে)",

  "Payment successful!": "পেমেন্ট সফল হয়েছে!",
  "{amount} verified": "{amount} যাচাই হয়েছে",
  "Payment complete — you can now close this window.": "পেমেন্ট সম্পন্ন হয়েছে — এখন এই উইন্ডোটি বন্ধ করতে পারেন।",
  "Returning to {merchant} in {sec}s…": "{sec} সেকেন্ডের মধ্যে {merchant}-এ ফিরে যাচ্ছে…",
  "This window will close in {sec}s…": "{sec} সেকেন্ডের মধ্যে উইন্ডোটি বন্ধ হবে…",
  "Continue now": "এখনই এগিয়ে যান",
  "Close now": "এখনই বন্ধ করুন",

  "Time expired · Payment pending": "সময় শেষ · পেমেন্ট অপেক্ষমাণ",
  "The checkout window closed because payment was not completed in time. This session is now marked as pending.":
    "নির্ধারিত সময়ের মধ্যে পেমেন্ট সম্পন্ন হয়নি। পেমেন্টটি এখন অপেক্ষমাণ অবস্থায় আছে।",
  "Session pending — you can now close this window.": "পেমেন্ট অপেক্ষমাণ — এখন এই উইন্ডোটি বন্ধ করতে পারেন।",

  "Payment cancelled": "পেমেন্ট বাতিল হয়েছে",
  "This payment was cancelled. No funds were moved.": "এই পেমেন্টটি বাতিল করা হয়েছে। কোনো টাকা লেনদেন হয়নি।",
  "Cancelled — you can close this window.": "বাতিল হয়েছে — এখন এই উইন্ডোটি বন্ধ করতে পারেন।",
  "Return to {merchant} now": "এখনই {merchant}-এ ফিরে যান",

  "Payment rejected": "পেমেন্ট গ্রহণ করা হয়নি",
  "We could not verify this payment, or it was rejected.": "পেমেন্টটি যাচাই করা যায়নি অথবা প্রত্যাখ্যান করা হয়েছে।",
  "Try again with the correct TrxID": "সঠিক TrxID দিয়ে আবার চেষ্টা করুন",
  "Cancel payment": "পেমেন্ট বাতিল করুন",

  "Pay to {merchant}": "{merchant}-কে পেমেন্ট",
  "Select payment method & account type": "পেমেন্ট মাধ্যম ও অ্যাকাউন্টের ধরন বেছে নিন",
  "Instant round-robin": "তাৎক্ষণিক নম্বর",
  "Assigning {method} receiving number…": "{method} নম্বর প্রস্তুত করা হচ্ছে…",
  "No online MFS channels are available right now. Please try again shortly.":
    "এই মুহূর্তে কোনো পেমেন্ট মাধ্যম চালু নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।",
  "{count} online": "{count}টি চালু",
  "Cash out to this {method} number": "এই {method} নম্বরে ক্যাশ আউট করুন",
  "Send money to this {method} number": "এই {method} নম্বরে সেন্ড মানি করুন",
  "Make payment to this {method} number": "এই {method} নম্বরে পেমেন্ট করুন",
  "Send money / cash-in to this {method} number": "এই {method} নম্বরে সেন্ড মানি / ক্যাশ ইন করুন",
  Copy: "কপি",
  Copied: "কপি হয়েছে",
  "Transaction ID (TrxID)": "ট্রানজেকশন আইডি (TrxID)",
  "Success: TRXSUCCESS · Pending: TRXPENDING · Reject: TRXFAIL":
    "সফল: TRXSUCCESS · অপেক্ষমাণ: TRXPENDING · বাতিল: TRXFAIL",
  "TRXSUCCESS, TRXPENDING, or TRXFAIL": "TRXSUCCESS, TRXPENDING বা TRXFAIL",
  "e.g. TRX987654321": "যেমন TRX987654321",
  "Test TrxIDs:": "টেস্ট TrxID:",
  "Verify & Submit Payment": "পেমেন্ট যাচাই ও জমা দিন",
  Back: "পেছনে",
  "Ref: {ref}": "রেফারেন্স: {ref}",

  "Please enter the MFS Transaction ID (TrxID).": "ট্রানজেকশন আইডি (TrxID) লিখুন।",
  "Verification failed": "যাচাই করা যায়নি",
  "Could not submit TrxID.": "TrxID জমা দেওয়া যায়নি।",
  "Could not assign receiving number": "পেমেন্ট নম্বর পাওয়া যায়নি",
  "Could not select payment method": "পেমেন্ট মাধ্যম নির্বাচন করা যায়নি",

  // Messages returned by the payments API
  "transaction ID must be 4-64 letters or digits": "ট্রানজেকশন আইডি ৪ থেকে ৬৪টি ইংরেজি অক্ষর বা সংখ্যার হতে হবে।",
  "this transaction ID has already been used for another payment":
    "এই ট্রানজেকশন আইডি অন্য একটি পেমেন্টে আগেই ব্যবহার করা হয়েছে।",
  "this payment is already being verified": "এই পেমেন্টটি ইতিমধ্যে যাচাই করা হচ্ছে।",
  "payment time expired — this session is now pending": "পেমেন্টের সময় শেষ — পেমেন্টটি এখন অপেক্ষমাণ।",
  "payment session not found": "পেমেন্টটি খুঁজে পাওয়া যায়নি।",
  "cannot change method after TrxID submission": "TrxID জমা দেওয়ার পর পেমেন্ট মাধ্যম পরিবর্তন করা যাবে না।",
  "failed to select payment channel": "পেমেন্ট মাধ্যম নির্বাচন করা যায়নি।",
  "no online MFS SIM is currently ready for bkash": "এই মুহূর্তে কোনো বিকাশ নম্বর চালু নেই।",
  "no online MFS SIM is currently ready for nagad": "এই মুহূর্তে কোনো নগদ নম্বর চালু নেই।",
  "no online MFS SIM is currently ready for rocket": "এই মুহূর্তে কোনো রকেট নম্বর চালু নেই।",
};

/** Text with no Bangla entry is shown as given. */
export function translate(lang: Lang, text: string, vars?: Record<string, string | number>): string {
  const template = lang === "bn" ? BN[text] ?? text : text;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
