import Link from "next/link";
import Image from "next/image";
import { Mail, MapPin } from "lucide-react";
import EmailLink from "@/components/EmailLink";

const Footer = () => {
  const currentYear = new Date().getFullYear();

  // Only link to routes that actually exist so crawlers never hit 404s.
  const productLinks = [
    { name: "Features", href: "/#features" },
    { name: "How It Works", href: "/#how-it-works" },
    { name: "Pricing", href: "/#pricing" },
    { name: "Mentor Library", href: "/mentor" },
  ];

  const exploreLinks = [
    { name: "Create a Mentor", href: "/mentor/new-mentor" },
    { name: "Dashboard", href: "/dashboard" },
    { name: "About", href: "/about" },
    { name: "Contact", href: "/contact" },
  ];

  const legalLinks = [
    { name: "Privacy Policy", href: "/privacy" },
    { name: "Terms of Service", href: "/terms" },
  ];

  return (
    <footer className="bg-surface-raised border-t border-border-subtle mt-20">
      <div className="container mx-auto px-6 pt-16 pb-8">
        {/* Main Footer Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
          {/* Brand Section */}
          <div className="md:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2.5 mb-4 group">
              <div>
                <Image src="/images/nexora.png" alt="Nexora logo" width={46} height={22} className="transition-transform duration-300 group-hover:scale-105" />
              </div>
              <span className="text-xl font-bold text-text-primary">Nexora</span>
            </Link>
            <p className="text-text-secondary text-sm mb-6 leading-relaxed max-w-sm">
              Transform your learning journey with AI-powered voice mentors. Master any subject through natural conversations.
            </p>

            {/* Contact Info */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-text-secondary text-sm">
                <Mail className="w-3.5 h-3.5 text-accent-blue" />
                <EmailLink />
              </div>
              <div className="flex items-center gap-2.5 text-text-secondary text-sm">
                <MapPin className="w-3.5 h-3.5 text-accent-blue" />
                <span>San Francisco, CA</span>
              </div>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h3 className="font-semibold text-text-primary text-sm mb-4">Product</h3>
            <ul className="space-y-2.5">
              {productLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-text-secondary text-sm hover:text-text-primary transition-colors duration-200"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Explore Links */}
          <div>
            <h3 className="font-semibold text-text-primary text-sm mb-4">Explore</h3>
            <ul className="space-y-2.5">
              {exploreLinks.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-text-secondary text-sm hover:text-text-primary transition-colors duration-200"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-border-subtle">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            {/* Copyright */}
            <p className="text-text-tertiary text-xs">
              &copy; {currentYear} Nexora. All rights reserved.
            </p>

            {/* Additional Links */}
            <div className="flex flex-wrap items-center gap-5 text-xs">
              {legalLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  className="text-text-tertiary hover:text-text-primary transition-colors duration-200"
                >
                  {link.name}
                </Link>
              ))}
              <a href="/sitemap.xml" className="text-text-tertiary hover:text-text-primary transition-colors duration-200">
                Sitemap
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
