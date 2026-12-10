type FooterProps = {
  copyrighttext: string;
};

export const Footer = ({ copyrighttext }: FooterProps) => {
  return (
    <footer>
      <p>{copyrighttext}</p>
    </footer>
  );
};
