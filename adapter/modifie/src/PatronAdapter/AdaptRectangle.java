package PatronAdapter;

public class AdaptRectangle implements Icarre {
	Rectangle rect;

	public AdaptRectangle(Rectangle rect) {
		super();
		this.rect = rect;
	}

	@Override
	public float Aire() {
		return rect.Aire();
	}

	@Override
	public float Perimetre() {
		return rect.Perimetre();
	}
}
