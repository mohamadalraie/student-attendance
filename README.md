# نظام سجل الحضور الذكي للطلاب

نظام متكامل لأخذ حضور الطلاب يومياً ومتابعة السجلات عبر تقويم شهري وسنوي وتقويم شخصي لكل طالب، جاهز للرفع والتشغيل مباشرة عبر Docker أو Coolify.

## التقنيات المستخدمة
- **الواجهة الأمامية (Frontend):** React + TypeScript + Tailwind CSS + Nginx Reverse Proxy
- **الخادم الخلفي (Backend):** NestJS + Prisma ORM
- **قاعدة البيانات (Database):** PostgreSQL 16
- **التشغيل (Deployment):** Docker & Docker Compose / Coolify

---

## الرفع على السيرفر عبر Coolify

تم تجهيز ملف `docker-compose.yml` ليكون متوافقاً مع **Coolify** (بدون `container_name` وبدون ربط منافذ مضيف متعارضة مع Traefik، مع دعم `SERVICE_FQDN_FRONTEND_80`).

1. ارفع المجلد إلى مستودع Git (GitHub / GitLab / Gitea).
2. من لوحة **Coolify**: اختر `+ New Resource` -> `Docker Compose` (عبر Public أو Private Repository).
3. في إعدادات المورد:
   - **Build Pack:** `Docker Compose`
   - **Base Directory:** `/`
   - **Docker Compose Location:** `/docker-compose.yml`
4. في قسم **Domains** لخدمة `frontend`: أدخل الدومين الخاص بك (مثلاً `https://attendance.yourdomain.com`) وسيقوم Coolify بتوليد شهادة SSL وتمرير الزيارات تلقائياً إلى المنفذ `80`.
5. في **Environment Variables** (اختياري):
   - `APP_TIMEZONE`: التوقيت المحلي المعتمد لبداية اليوم الجديد تلقائياً (الافتراضي `UTC+3`).
   - `POSTGRES_PASSWORD`: يُفضّل تغييره لكلمة مرور قوية على السيرفر.
   - `POSTGRES_DB` و `POSTGRES_USER`: لهما قيم افتراضية جاهزة ويمكن تعديلهما حسب الحاجة.
6. اضغط **Deploy**.

---

## التشغيل المحلي عبر Docker

```bash
docker compose up -d --build
```

ملف `docker-compose.override.yml` يقوم تلقائياً بفتح المنفذ `8080` محلياً، لتتمكن من فتح التطبيق على:
- `http://localhost:8080`
