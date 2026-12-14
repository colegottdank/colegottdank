export default function NotFound() {
  return (
    <main className="portfolio min-h-dvh grid place-content-center text-center p-6">
      <h1 className="font-bold">
        <span className="block text-9xl leading-none mb-6" style={{ textShadow: "-4px -2px #25f4ee, 4px 2px #fe2c55" }}>404</span>
        I couldn’t find that page.
      </h1>
      <p className="mt-2">
        I did find <a className="text-[#0000EE] underline" href="/?v=246">a puppy riding a turtle</a>.
      </p>
      <a className="mt-8 text-[#0000EE] underline justify-self-center" href="/">Back home</a>
    </main>
  );
}
