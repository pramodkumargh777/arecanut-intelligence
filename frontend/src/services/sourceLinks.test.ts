import { describe, expect, it } from "vitest";
import { exportableUrl, linkableUrl } from "./sourceLinks";

describe("source links", () => {
  it("never links to the cooperatives or KRAMA", () => {
    for (const url of [
      "https://mamcos.info/areca-market-rates",
      "https://mamcos.info/public/areca/root-grub",
      "https://www.tssindia.in/others/about-arecanut/marketing",
      "https://webapi.tssindia.in/getrateshomepage?location=sirsi",
      "https://www.tumcos.com/market-rates.php?lang=en",
      "https://members.tmssirsi.com/",
      "https://krama.karnataka.gov.in/Reports/Main_rep",
      "HTTPS://MAMCOS.INFO/x",
    ]) {
      expect(linkableUrl(url)).toBeUndefined();
      expect(exportableUrl(url)).toBe("");
    }
  });

  it("keeps AGMARKNET and other publishers", () => {
    for (const url of ["https://agmarknet.gov.in/", "https://api.data.gov.in/resource/x", "https://cpcri.gov.in/", "https://dasd.gov.in/report.pdf"]) {
      expect(linkableUrl(url)).toBe(url);
    }
  });

  it("does not match look-alike hosts or bad input", () => {
    expect(linkableUrl("https://notmamcos.info/")).toBe("https://notmamcos.info/");
    expect(linkableUrl(null)).toBeUndefined();
    expect(linkableUrl("")).toBeUndefined();
    expect(linkableUrl("http://[::1")).toBeUndefined();
    expect(linkableUrl("/files/report.pdf")).toBe("/files/report.pdf");
  });
});

import { titleCase } from "./places";
describe("place names in title case", () => {
  it("tidies capitals but keeps acronyms, initials and mixed-case names", () => {
    expect(titleCase("SAGARA")).toBe("Sagara");
    expect(titleCase("APMC THIRTHAHALLI")).toBe("APMC Thirthahalli");
    expect(titleCase("SHIVAMOGGA (NEW)")).toBe("Shivamogga (New)");
    expect(titleCase("H.D.KOTE")).toBe("H.D.Kote");
    expect(titleCase("K.R. NAGAR")).toBe("K.R. Nagar");
    expect(titleCase("Hosanagara")).toBe("Hosanagara");
    expect(titleCase("ಶಿರಸಿ")).toBe("ಶಿರಸಿ");
    expect(titleCase("")).toBe("");
  });
});
