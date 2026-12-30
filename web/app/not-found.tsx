// Fallback for unknown paths outside a valid locale segment.
export default function NotFound() {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <p style={{ padding: "2rem" }}>الصفحة غير موجودة. Page not found.</p>
      </body>
    </html>
  );
}
