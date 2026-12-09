package PatronAdapter;

public class Programme {

	public static void main(String[] args) {
		// calculer l'aire et le perimetre d'un carre
		Carre carre = new Carre(10);
		System.out.println("L'aire du carre est: " + carre.Aire());
		System.out.println("Le perimetre du carre est: " + carre.Perimetre());

		// calculer l'aire et le perimetre d'un rectangle
		Icarre adRectangle = new AdaptRectangle(new Rectangle(12, 2));
		System.out.println("L'aire du rectangle est: " + adRectangle.Aire());
		System.out.println("Le perimetre du rectangle est: " + adRectangle.Perimetre());

		// calculer l'aire et le perimetre d'un trapeze
		Icarre adTrapeze = new AdaptTrapeze(new Trapeze(10, 6, 4, 5, 5));
		System.out.println("L'aire du trapeze est: " + adTrapeze.Aire());
		System.out.println("Le perimetre du trapeze est: " + adTrapeze.Perimetre());

		// calculer l'aire et le perimetre d'un cylindre
		Icarre adCylindre = new AdaptCylindre(new Cylindre(3, 5));
		System.out.println("L'aire du cylindre est: " + adCylindre.Aire());
		System.out.println("Le perimetre du cylindre est: " + adCylindre.Perimetre());
	}
}
