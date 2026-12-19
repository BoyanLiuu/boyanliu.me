import { siteConfig } from "@/config/site";
import { certifications } from "@/data/experience";

/**
 * The bio, with any certification it names turned into its verification link.
 *
 * Inline content only — no wrapper element — because the three places that show
 * the bio each set their own type scale on the paragraph around it: the home
 * hero at lead size, `/about` at Title small, `/resume` at body.
 *
 * THE MATCH IS ON THE CERTIFICATION'S OWN `name`, which is what keeps the two
 * sources in step. The bio is a single string in `site.json`, so a URL cannot
 * live inside it; the credential and its link live in `experience.json`
 * instead. Rename the certification there and the link follows the rename. A
 * bio that never mentions one, or a certification with no `url`, renders as
 * plain text rather than failing.
 */
export const BioText = () => {
  const { bio } = siteConfig.author;
  const cert = certifications.find(
    (item) => item.url && bio.includes(item.name),
  );
  if (!cert?.url) return bio;

  const [before, ...after] = bio.split(cert.name);
  return (
    <>
      {before}
      <a
        href={cert.url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-4 hover:text-accent"
      >
        {cert.name} ↗
        <span className="sr-only">
          , verify the credential (opens in a new tab)
        </span>
      </a>
      {after.join(cert.name)}
    </>
  );
};
