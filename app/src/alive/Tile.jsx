import { colourOf, shortName } from './model.js';

/** A brand as the cover of a small book: its letters, always in the same colour. */
export default function Tile({ name }) {
  return (
    <span className={`tile t${colourOf(name)}`} aria-hidden="true">
      {shortName(name)}
    </span>
  );
}
