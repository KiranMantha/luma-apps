import './Card.css';

type CardProps = {
  image?: { url: string };
  title: string;
  description: string;
};

export const Card = ({ image, title, description }: CardProps) => {
  return (
    <div className="card">
      {image && <img src={image.url} alt="Card image" className="card-image" />}

      <div className="card-body">
        <h3 className="card-title">{title}</h3>

        <p className="card-description">{description}</p>
      </div>
    </div>
  );
};
