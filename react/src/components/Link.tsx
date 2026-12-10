type LinkProps = {
  label: string;
  url?: string;
};

export const Link = ({ label, url }: LinkProps) => {
  return url ? <a href={url}>{label}</a> : <span>{label}</span>;
};
