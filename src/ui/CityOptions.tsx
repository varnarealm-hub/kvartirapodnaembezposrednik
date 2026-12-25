import { BIG, REST } from '../data/cities'

/** Големите градове са най-горе, останалите по азбучен ред */
export const CityOptions = () => <><optgroup label="Големите градове">{BIG.map((c) => <option key={c.slug}>{c.name}</option>)}</optgroup><optgroup label="Още градове">{REST.map((c) => <option key={c.slug}>{c.name}</option>)}</optgroup></>
