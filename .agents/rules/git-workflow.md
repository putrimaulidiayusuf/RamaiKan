# Aturan Workflow Git RamaiKan

1. **Setiap Perubahan Wajib Commit**:
   - Jangan biarkan perubahan kode menumpuk tanpa dicommit.
   - Gunakan format conventional commits yang deskriptif (misal: `feat(...)`, `fix(...)`, `refactor(...)`).

2. **Branch Sekali Pakai (Disposable Feature Branch)**:
   - Selalu buat branch baru sekali pakai untuk setiap fitur/perubahan (misal: `feature/<nama-fitur>` atau `fix/<nama-bug>`).
   - Push branch tersebut ke remote origin.

3. **Wajib Buat Pull Request (PR)**:
   - Setelah branch di-push, selalu buat Pull Request ke branch target (`main`) via GitHub API.
   - Cantumkan ringkasan perubahan pada body PR.
   - Aturan ini **wajib dilakukan setiap ada perubahan**, baik saat diminta secara eksplisit maupun tanpa diminta.
