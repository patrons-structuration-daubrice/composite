package PatronAdapter;

public class AdaptCylindre implements Icarre {
	Cylindre cylindre;

	public AdaptCylindre(Cylindre cylindre) {
		super();
		this.cylindre = cylindre;
	}

	@Override
	public float Aire() {
		return cylindre.Aire();
	}

	@Override
	public float Perimetre() {
		return cylindre.Perimetre();
	}
}
