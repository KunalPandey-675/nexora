interface JsonLdProps {
  data: Record<string, unknown>;
}

// Renders schema.org structured data as JSON-LD. `<` is escaped so the JSON
// can never break out of the script tag.
export default function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
