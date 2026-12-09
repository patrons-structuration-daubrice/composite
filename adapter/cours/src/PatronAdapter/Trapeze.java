package PatronAdapter;

public class Trapeze {
	public float Gbase;
	public float Pbase;
	public float Hauteur;
	public float cote1;
	public float cote2;

	public Trapeze(float Gbase, float Pbase, float Hauteur, float cote1, float cote2) {
		this.Gbase = Gbase;
		this.Pbase = Pbase;
		this.Hauteur = Hauteur;
		this.cote1 = cote1;
		this.cote2 = cote2;
	}

	public float Aire() {
		return (Gbase + Pbase) * Hauteur / 2;
	}

	public float Perimetre() {
		return Gbase + Pbase + cote1 + cote2;
	}
}
