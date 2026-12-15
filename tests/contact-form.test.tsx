import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ContactForm } from "@/components/contact/contact-form";

const labels = {
  title: "Contact",
  name: "Your name",
  email: "Email",
  message: "Message",
  send: "Send",
  sending: "Sending…",
  success: "Message sent",
  successDesc: "Thanks, I will reply soon.",
  error: "Failed to send. Please try again.",
  namePlaceholder: "Jane",
  emailPlaceholder: "jane@example.com",
  messagePlaceholder: "Hello…",
};

function fillForm() {
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Jane" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "jane@example.com" } });
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Hello there" } });
}

describe("ContactForm", () => {
  it("label terasosiasi ke input (bisa diakses getByLabelText)", () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })));
    render(<ContactForm labels={labels} />);
    expect(screen.getByLabelText("Your name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toBeInTheDocument();
  });

  it("menampilkan error sebagai alert saat submit gagal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 502, json: async () => ({ error: "Submission failed" }) })),
    );
    render(<ContactForm labels={labels} />);
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Failed to send. Please try again.");
  });

  it("menampilkan sukses saat submit berhasil", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ success: true }) })),
    );
    render(<ContactForm labels={labels} />);
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(await screen.findByText("Message sent")).toBeInTheDocument();
  });

  it("menampilkan error saat fetch reject (jaringan putus)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    render(<ContactForm labels={labels} />);
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Failed to send. Please try again.",
    );
  });
});
