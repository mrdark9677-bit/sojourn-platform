export function formatAnnualPrice(amountCents: number, currency = "INR"): string {
  const major = amountCents / 100;
  if (currency.toUpperCase() === "INR") {
    if (major >= 100000) {
      const lakhs = major / 100000;
      const formatted = Number.isInteger(lakhs) ? String(lakhs) : lakhs.toFixed(2).replace(/0$/, "");
      return `₹${formatted}L`;
    }
    return `₹${major.toLocaleString("en-IN")}`;
  }
  return `$${major.toLocaleString("en-US")}`;
}
