import { describe, expect, it } from "vitest";
import { scrubEvent } from "./scrub";

describe("scrubEvent", () => {
  it("masque le token d'activation dans toutes les propriétés texte", () => {
    const event = {
      event: "$pageview",
      properties: {
        $current_url: "http://localhost:3000/activate?token=abc-123&x=1",
        $referrer: "https://mail.example.com/?token=abc-123",
        nested: { url: "/activate?token=abc-123" },
        slug: "automatiser-avec-make",
      },
      $set_once: { $initial_current_url: "/activate?token=abc-123" },
    };
    const scrubbed = scrubEvent(event);
    expect(JSON.stringify(scrubbed)).not.toContain("abc-123");
    expect(scrubbed?.properties.$current_url).toBe(
      "http://localhost:3000/activate?token=<MASKED>&x=1",
    );
    expect(scrubbed?.properties.slug).toBe("automatiser-avec-make");
  });

  it("laisse passer un event sans token et null", () => {
    const event = { event: "course_viewed", properties: { slug: "s" } };
    expect(scrubEvent(event)).toEqual(event);
    expect(scrubEvent(null)).toBeNull();
  });
});
