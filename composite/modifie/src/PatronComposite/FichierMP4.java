package PatronComposite;

public class FichierMP4 extends Element {

	public FichierMP4(String nom) {
		super(nom, "mp4");
	}

	@Override
	public void decrire() {
		System.out.println(nom + " (" + type + ")");
	}
}
