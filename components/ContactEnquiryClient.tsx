"use client";

import React, { useState } from "react";

export function ContactEnquiryClient() {
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerName, email, message, website }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error || "Unable to submit enquiry." });
      } else {
        setFeedback({
          ok: true,
          text: data.message || "Enquiry recorded.",
        });
        setCustomerName("");
        setEmail("");
        setMessage("");
      }
    } catch {
      setFeedback({ ok: false, text: "Network error reaching enquiry service." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      data-testid="contact-enquiry-form"
      className="rounded-3xl bg-white p-6 md:p-8 border border-[#15110d]/10 space-y-4 max-w-2xl"
    >
      <h2 className="text-lg font-extrabold text-[#15110d]">Send an Atelier Enquiry</h2>
      <p className="text-xs text-[#6f685f]">
        Submitted messages persist to the server database (`enquiries`) for review in merchant operations.
      </p>

      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        aria-hidden="true"
        className="hidden"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="enq-name">
            Your Name
          </label>
          <input
            id="enq-name"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Full name"
            className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="enq-email">
            Email Address
          </label>
          <input
            id="enq-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="enq-msg">
          Message (saree slug, blouse sizing, or appointment query)
        </label>
        <textarea
          id="enq-msg"
          required
          minLength={8}
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your drape or order question..."
          className="w-full rounded-xl border border-[#15110d]/20 p-3 text-sm"
        />
      </div>

      {feedback && (
        <p
          role="status"
          data-testid="contact-enquiry-status"
          className="text-xs font-semibold"
          style={{ color: feedback.ok ? "#216e34" : "#8e1b2c" }}
        >
          {feedback.text}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        data-testid="contact-enquiry-submit"
        className="pill-btn pill-btn--kumkum text-xs"
      >
        <span>{busy ? "Recording enquiry..." : "Send Enquiry"}</span>
        <span className="pill-btn__circle">→</span>
      </button>
    </form>
  );
}
