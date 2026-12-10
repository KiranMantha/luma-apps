import './Header.css';

type MenuLink = {
  linkname: string;
  linkurl: string;
};

type HeaderProps = {
  brandname: string;
  menu?: MenuLink[];
};

export const Header = ({ brandname, menu }: HeaderProps) => {
  return (
    <header>
      <p className="brandName">{brandname}</p>
      <nav>
        <ul>
          {(menu ?? []).map((item) => (
            <li key={item.linkurl}>
              <a href={item.linkurl}>{item.linkname}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
};
