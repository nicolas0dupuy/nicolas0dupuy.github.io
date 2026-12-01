# Modèle mathématique — Sudoku 3D $8 \times 8 \times 8$ sur $\mathbb{F}_8$

## 1. Espace des coordonnées et des symboles

La grille est un cube $G = \{0, \dots, 7\}^3$ de $512$ cases, à remplir avec les symboles $\{1, \dots, 8\}$.

On identifie $\{0, \dots, 7\}$ à l'espace vectoriel $\mathbb{F}_2^3$ (ou au corps fini $\mathbb{F}_8 = \mathbb{F}_2[\alpha]/(\alpha^3 + \alpha + 1)$) via la décomposition binaire sur $3$ bits :
$$u \in \{0, \dots, 7\} \longleftrightarrow (u_2, u_1, u_0) \in \mathbb{F}_2^3, \qquad u = 4u_2 + 2u_1 + u_0.$$

- Le bit de poids faible $u_0 \in \mathbb{F}_2$ indique la position **dans** le bloc de taille $2$.
- Les deux bits de poids fort $(u_2, u_1) \in \mathbb{F}_2^2$ indexent le **bloc** ($0$ à $3$) le long de l'axe.

## 2. Contraintes de la grille

Une application $f : (\mathbb{F}_2^3)^3 \to \mathbb{F}_2^3$ (décalée de $+1$ pour obtenir $\{1,\dots,8\}$) est valide si et seulement si elle est bijective sur chacune des $256$ régions suivantes (de taille $8$) :

1. **Lignes selon $X$** ($64$ régions) : à $(y, z)$ fixés, $x \mapsto f(x, y, z)$ est bijective.
2. **Lignes selon $Y$** ($64$ régions) : à $(x, z)$ fixés, $y \mapsto f(x, y, z)$ est bijective.
3. **Lignes selon $Z$** ($64$ régions) : à $(x, y)$ fixés, $z \mapsto f(x, y, z)$ est bijective.
4. **Cubes $2 \times 2 \times 2$** ($64$ régions) : à $(x_2, x_1, y_2, y_1, z_2, z_1)$ fixés, $(x_0, y_0, z_0) \mapsto f(x, y, z)$ est bijective.

## 3. Construction algébrique linéaire

On définit d'abord une grille de base linéaire sur $\mathbb{F}_2^3$ :
$$L(x, y, z) = A x \oplus B y \oplus C z \pmod 2$$
où $A, B, C \in M_3(\mathbb{F}_2)$ (ou, en utilisant $\mathbb{F}_8$, $L(x,y,z) = \lambda_x x + \lambda_y y + \lambda_z z$ avec $\lambda_x, \lambda_y, \lambda_z \in \mathbb{F}_8^\times$).

### Conditions nécessaires et suffisantes sur $(A, B, C)$

- **Lignes $X, Y, Z$** : à deux coordonnées fixées, la variation selon la troisième vaut $A x$, $B y$ ou $C z$ (à constante près). Il faut et il suffit donc que :
  $$A, B, C \in \mathrm{GL}_3(\mathbb{F}_2) \quad (\det A = \det B = \det C = 1 \pmod 2).$$
- **Cubes $2 \times 2 \times 2$** : à bits forts fixés, faire varier $(x_0, y_0, z_0) \in \mathbb{F}_2^3$ revient à ajouter :
  $$x_0 a_0 \oplus y_0 b_0 \oplus z_0 c_0$$
  où $a_0, b_0, c_0 \in \mathbb{F}_2^3$ sont les **premières colonnes** (correspondant au bit $0$) de $A, B, C$. Cette application est bijective si et seulement si la matrice formée par ces trois colonnes est inversible :
  $$[a_0 \mid b_0 \mid c_0] \in \mathrm{GL}_3(\mathbb{F}_2).$$

*(Dans le cas particulier de $\mathbb{F}_8$ avec $L(x,y,z) = \lambda_x x + \lambda_y y + \lambda_z z$, la multiplication par $\lambda$ est automatiquement dans $\mathrm{GL}_3(\mathbb{F}_2)$ pour $\lambda \neq 0$, et la condition sur les cubes signifie simplement que $\{\lambda_x, \lambda_y, \lambda_z\}$ est une $\mathbb{F}_2$-base de $\mathbb{F}_8$, par exemple $\{1, \alpha, \alpha^2\}$.)*

## 4. Randomisation par symétries conservant les contraintes

Pour briser la linéarité globale et générer des grilles variées en temps $O(512)$ sans backtracking, on compose $L$ avec les transformations suivantes, qui préservent toutes les $256$ régions :

1. **Choix aléatoire** de $(A, B, C)$ respectant les conditions ci-dessus (on tire une base aléatoire $(a_0, b_0, c_0)$ dans $\mathrm{GL}_3(\mathbb{F}_2)$, puis on complète chaque matrice dans $\mathrm{GL}_3(\mathbb{F}_2)$).
2. **Permutations d'axes respectant les blocs** ($384 = 4! \times 2^4$ par axe) : sur chacun des axes $X, Y, Z$, on permute aléatoirement les $4$ paires de tranches $\{2k, 2k+1\}$ ($4!$), et l'on échange aléatoirement les $2$ tranches internes de chaque paire ($2^4$).
3. **Permutation des symboles** : on applique une bijection aléatoire $\sigma \in S_8$ ($8! = 40\,320$) sur les valeurs $\{1, \dots, 8\}$.
