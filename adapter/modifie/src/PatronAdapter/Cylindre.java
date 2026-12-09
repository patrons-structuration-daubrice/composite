package PatronAdapter;

public class Cylindre {
	public float rayon;
	public float hauteur;

	public Cylindre(float rayon, float hauteur) {
		this.rayon = rayon;
		this.hauteur = hauteur;
	}

	// aire totale du cylindre : 2 * pi * r * (r + h)
	public float Aire() {
		return (float) (2 * Math.PI * rayon * (rayon + hauteur));
	}

	// perimetre du cercle de base : 2 * pi * r
	public float Perimetre() {
		return (float) (2 * Math.PI * rayon);
	}
}
