import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Exige sesión y que is_admin() sea true. Si no, manda al login. */
export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const acceso = await auth.acceso();
  if (acceso === 'admin') return true;
  return router.createUrlTree(['/admin/login'], {
    queryParams: acceso === 'no-admin' ? { acceso: 'denegado' } : {},
  });
};

/** El login no se muestra si ya sos admin. */
export const loginGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.acceso()) === 'admin' ? router.createUrlTree(['/admin']) : true;
};
