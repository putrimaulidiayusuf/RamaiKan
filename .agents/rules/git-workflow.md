# Aturan Workflow Git RamaiKan

1. **DILARANG KERAS PUSH LANGSUNG KE `main`**:
   - **JANGAN PERNAH** melakukan `git push origin main` secara langsung dalam kondisi apapun.
   - Branch `main` hanya boleh menerima perubahan melalui merge Pull Request (PR).

2. **Branch Baru Sekali Pakai untuk Setiap Perubahan**:
   - Untuk SETIAP perubahan atau perbaikan, **wajib membuat branch baru** (misal: `feature/<nama-fitur>` atau `fix/<nama-perubahan>`).
   - Setiap commit dilakukan di branch khusus tersebut.
   - Push hanya dilakukan ke branch baru tersebut: `git push -u origin <nama-branch-baru>`.

3. **Format Commit Deskriptif**:
   - Gunakan format conventional commits yang jelas (misal: `feat(...)`, `fix(...)`, `refactor(...)`).

4. **Wajib Buat Pull Request (PR) ke `main`**:
   - Setelah branch baru di-push ke origin, buat Pull Request yang menargetkan branch `main` via GitHub API.
   - Cantumkan deskripsi jelas mengenai perubahan yang dilakukan.
   - Aturan ini **wajib dilakukan setiap ada perubahan**, baik saat diminta secara eksplisit maupun tanpa diminta.
