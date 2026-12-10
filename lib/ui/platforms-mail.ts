// Self-hosted and SaaS Email login platforms. `Cloud Mail` bundles the
// MIT-licensed `maillab/cloud-mail` PWA icon locally at `/brand/cloud-mail.png`.

import { Gmail } from "developer-icons";
import { png, svg } from "./brand";
import {
  MailcowIcon,
  PosteIcon,
  ProtonMailIcon,
  RoundcubeIcon,
  ZohoMailIcon,
} from "./custom-brand-icons";
import type { Platform } from "./platforms-extra";

export const MAIL_PLATFORMS: Platform[] = [
  {
    id: "cloud-mail",
    name: "Cloud Mail",
    category: "mail",
    domains: ["skymail.ink"],
    aliases: ["cloud mail", "cloudmail", "skymail"],
    selfHosted: true,
    urlPlaceholder: "https://mail.example.com",
    icon: png("cloud-mail"),
  },
  {
    id: "mailcow",
    name: "Mailcow",
    category: "mail",
    domains: [],
    aliases: ["mailcow"],
    selfHosted: true,
    urlPlaceholder: "https://mail.example.com",
    icon: svg(MailcowIcon),
  },
  {
    id: "roundcube",
    name: "Roundcube",
    category: "mail",
    domains: [],
    aliases: ["roundcube"],
    selfHosted: true,
    urlPlaceholder: "https://webmail.example.com",
    icon: svg(RoundcubeIcon),
  },
  {
    id: "poste",
    name: "Poste.io",
    category: "mail",
    domains: ["poste.io"],
    aliases: ["poste.io"],
    selfHosted: true,
    urlPlaceholder: "https://mail.example.com",
    icon: svg(PosteIcon),
  },
  {
    id: "gmail",
    name: "Gmail",
    category: "mail",
    domains: ["mail.google.com", "gmail.com"],
    aliases: ["gmail"],
    icon: svg(Gmail),
  },
  {
    id: "proton-mail",
    name: "Proton Mail",
    category: "mail",
    domains: ["mail.proton.me", "proton.me", "protonmail.com"],
    aliases: ["proton mail", "protonmail"],
    icon: svg(ProtonMailIcon),
  },
  {
    id: "zoho-mail",
    name: "Zoho Mail",
    category: "mail",
    domains: ["mail.zoho.com"],
    aliases: ["zoho mail", "zohomail"],
    icon: svg(ZohoMailIcon),
  },
];
