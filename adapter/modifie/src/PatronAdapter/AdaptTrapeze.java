package PatronAdapter;

public class AdaptTrapeze implements Icarre {
	Trapeze trapeze;

	public AdaptTrapeze(Trapeze trapeze) {
		super();
		this.trapeze = trapeze;
	}

	@Override
	public float Aire() {
		return trapeze.Aire();
	}

	@Override
	public float Perimetre() {
		return trapeze.Perimetre();
	}
}
