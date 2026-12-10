import { Link } from './Link';

type PriceTable = {
  headers: { id: string; label: string }[];
  rows: Record<string, string>[];
  caption?: string;
  footnote?: string;
};

type BannerProps = {
  id?: string;
  pricetable?: PriceTable;
  disclaimer?: string;
  link?: { label: string; url?: string };
};

export const Banner = ({ pricetable, disclaimer, link }: BannerProps) => {
  return (
    <section className="banner">
      {pricetable && (
        <table>
          {pricetable.caption && <caption>{pricetable.caption}</caption>}
          <thead>
            <tr>
              {pricetable.headers.map((header) => (
                <th key={header.id}>{header.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pricetable.rows.map((row, i) => (
              <tr key={i}>
                {pricetable.headers.map((header) => (
                  <td key={header.id}>{row[header.id]}</td>
                ))}
              </tr>
            ))}
          </tbody>
          {pricetable.footnote && (
            <tfoot>
              <tr>
                <td colSpan={pricetable.headers.length}>{pricetable.footnote}</td>
              </tr>
            </tfoot>
          )}
        </table>
      )}
      {disclaimer && <div dangerouslySetInnerHTML={{ __html: disclaimer }} />}
      {link && <Link label={link.label} url={link.url} />}
    </section>
  );
};
