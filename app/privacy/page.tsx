export const metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  return (
    <main id="main" className="mx-auto max-w-2xl space-y-4 p-10 text-sm leading-6 text-[#e4e4e7]">
      <h1 className="text-2xl font-semibold text-[#f5f3ff]">Privacy</h1>
      <p>
        Placeholder for a lawyer-reviewed policy. Questions you submit are stored as reading
        content and may be special-category data. NASA does not receive your questions.
      </p>
      <p>
        Identity service processes sign-in. Retention, DSR, and DPIA are owner decisions (`docs/context/gaps.md`
        Q5, `docs/audit/owner-blocked.md`).
      </p>
    </main>
  );
}
