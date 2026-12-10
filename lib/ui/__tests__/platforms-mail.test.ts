import { describe, expect, it } from "vitest";
import {
  findPlatform,
  findPlatformInTitle,
  resolveLoginPlatform,
} from "../platforms";

describe("email & self-hosted mail platforms", () => {
  it("resolves Cloud Mail via explicit id, custom domain, skymail.ink URL, and legacy titles", () => {
    const byId = resolveLoginPlatform({
      platform: "cloud-mail",
      url: "https://mail.example.com",
      title: "Work Mail",
    });
    expect(byId?.id).toBe("cloud-mail");
    expect(byId?.selfHosted).toBe(true);

    expect(findPlatform("https://skymail.ink")?.id).toBe("cloud-mail");
    expect(
      resolveLoginPlatform({
        title: "DrisDevA Skymail",
        username: "drisdevA@skymail.ink",
        url: "",
      })?.id,
    ).toBe("cloud-mail");
    expect(
      resolveLoginPlatform({
        title: "Cloud Mail Nội Bộ",
        url: "https://mail.internal.example.com",
      })?.id,
    ).toBe("cloud-mail");
    expect(findPlatformInTitle("Cloud-Mail Prod")?.id).toBe("cloud-mail");
  });

  it("distinguishes Gmail from Google and scopes Zoho Mail accurately", () => {
    expect(findPlatform("https://mail.google.com")?.id).toBe("gmail");
    expect(findPlatform("https://sub.mail.google.com")?.id).toBe("gmail");
    expect(findPlatform("https://gmail.com")?.id).toBe("gmail");
    expect(findPlatform("https://accounts.google.com")?.id).toBe("google");
    expect(findPlatformInTitle("Gmail Webmail")?.id).toBe("gmail");

    expect(findPlatform("https://mail.zoho.com")?.id).toBe("zoho-mail");
    expect(findPlatformInTitle("Zoho Mail Team")?.id).toBe("zoho-mail");
    expect(findPlatformInTitle("Zoho CRM")).toBeNull();
  });

  it("matches Proton Mail, Mailcow, Roundcube, and Poste.io without broad false positives", () => {
    expect(findPlatform("https://mail.proton.me")?.id).toBe("proton-mail");
    expect(findPlatformInTitle("Proton Mail Backup")?.id).toBe("proton-mail");
    expect(findPlatformInTitle("Proton VPN")).toBeNull();

    expect(findPlatformInTitle("Mailcow KVM4")?.id).toBe("mailcow");
    expect(findPlatformInTitle("Roundcube Webmail")?.id).toBe("roundcube");
    expect(findPlatformInTitle("Company Webmail")).toBeNull();

    expect(findPlatformInTitle("Poste.io Admin")?.id).toBe("poste");
    expect(findPlatformInTitle("Poste Italiane")).toBeNull();
  });

  it("never infers email platforms from email addresses in username, title, or bare URL input", () => {
    expect(
      resolveLoginPlatform({
        title: "Internal Server",
        username: "dev@gmail.com",
        url: "https://srv.example.com",
      }),
    ).toBeNull();
    expect(findPlatformInTitle("Internal VPS (ops@gmail.com)")).toBeNull();
    expect(findPlatform("user@gmail.com")).toBeNull();
    expect(findPlatformInTitle("App Xa\u0301c thu\u031b\u0323c")).toBeNull();
  });
});
