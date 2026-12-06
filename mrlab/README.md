# mrlab — MR fiziği laboratuvar paketi

Jupyter defterlerinde (`notebooks/`) kullanılan, yalnız **numpy + scipy** gerektiren Python paketi.
Her fonksiyonun docstring'inde formül ve birimler yazılıdır; her modül `tests/` altında analitik karşılığıyla
doğrulanır (`pytest -q tests`, 51 test). Sabitler ve phantom, sitedeki simülasyon motoruyla (`mrsim.js`) birebir aynıdır;
defterdeki sayılar sayfadaki simülasyonlarla karşılaştırılabilir.

**Konvansiyonlar** (ARCHITECTURE.md §7): `dM/dt = γ M×B`, presesyon `ω = −γB0 ẑ` (+z'den bakınca saat yönü),
dönen çerçevede `B_eff,z = −Δω/γ`, k‑uzayı çekirdeği `e^{−i2πk·r}`, `fft2c = fftshift(fft2(ifftshift(x)))`,
`γ = 2.6752218744e8 rad/s/T`, `γ̄ = γ/2π = 42.577478518 MHz/T` (3 T → 127.73 MHz).
Bloch/sinyal modülleri SI (s, T, Hz); doku tablosu ve sekans denklemleri ms kullanır (yalnız oranlar önemlidir).

```python
import mrlab
from mrlab import bloch, relax, kspace, fourier, sequences, phantom
```

## Modüller

Modüller öğrenme zincirinin sırasını izler. "Derste" sütunu, modülün hesaplarının sitedeki hangi modüllerde kullanıldığını gösterir.

| Modül | API | Derste |
|---|---|---|
| `constants` | `gamma`, `gammabar`, `hbar`, `kB`, `mu_p`, `TISSUES` (3 T: T1/T2 ms, ρ), `larmor(B0)→(ω0, f0)`, `zeeman_split(B0)`, `boltzmann_ratio(B0, T)`, `equilibrium_magnetization(B0, T, n)` | M04, M05, M27 |
| `vectors` | `cross`, `dot`, `norm`, `angle_between`, `rot_x/rot_y/rot_z(angle)`, `rot_axis(axis, angle)`, `precess_step(M, B, dt)` | M00, M04, M06 |
| `bloch` | `bloch_rhs(M, B, T1, T2, M0)`, `simulate(M_init, B_func, T1, T2, M0, t_end, dt, method='rk4' / 'euler')→(t, M)`, `rotating_frame_B(B1, phase, domega)`, `hard_pulse(M, alpha, phase)`, `free_precession(M, T1, T2, M0, t, domega)`, `flip_angle(B1, tau)=γB1τ`, `b1_for_flip(alpha, tau)` | M08–M10 |
| `relax` | `t1_recovery(t, T1, Mz0, M0)`, `t2_decay(t, T2, Mxy0)`, `t2star(T2, T2p)`, `ir_curve(t, T1, M0)`, `null_ti(T1)=T1 ln2`, `fit_t1(TI, S, model='ir' / 'sr', p0)→(T1, ci)` | M10–M12, M24 |
| `signal` | `fid(t, T2s, df, phi0, A)`, `lab_signal(t, f0, T2s, df, phi0, A)`, `demodulate(s, f_lo, t)`, `lowpass(s, fs, fc)`, `iq(s)`, `spectrum(s, fs)`, `add_noise(s, sigma, rng)`, `snr(signal, noise)` | M13, M28 |
| `sampling` | `adc(s_func, fs, N, t0)`, `dwell(fs)`, `bandwidth(fs)`, `nyquist(fs)`, `readout_duration(N, fs)`, `alias_freq(f, fs)`, `sinc_interp(t_samples, s, t)` | M14 |
| `gradients` | `local_frequency(G, r, B0)`, `phase_accum(G, t, r)=γ∫G·r dt`, `k_of_t(G, t)=γ̄∫G dt`, `gradient_area_for_k(k_target, duration)`, `trajectory_from_gradients(Gx, Gy, t)`, `cartesian_gradients(N, FOV, T_read, n_pe)→dict(t, Gx, Gy, kx, ky, t_adc, dk, kmax, G_read, dwell, …)` | M16–M18, M22, M30, M31 |
| `fourier` | `dft` (O(N²)), `idft`, `fft1c`, `ifft1c`, `fft2c`, `ifft2c`, `freq_axis(N, fs)`, `space_axis(N, dx)`, `zero_pad(k, factor)`, `crop_center(x, N)` | M19, M20 |
| `kspace` | `grid(N, FOV)`, `signal_from_object(rho, kx, ky, FOV)` (doğrudan toplam), `forward(rho)`, `recon(k)=abs(ifft2c(k))`; maskeler `center(N, r)`, `periphery(N, r)`, `every_other_line(N, offset)`, `truncate(N, keep)`, `random(N, frac, rng, fully_sampled_center)`, `apply_mask(k, mask)` | M18, M20, M29, M30 |
| `radon` | `radon(img, angles)`, `backproject(sino, angles, N)`, `ramlak(sino, pad_factor, window)`, `fbp(sino, angles, window)`, `fourier_slice(img, angle, pad)→(P, L)` | M21 |
| `sequences` | `spin_echo_signal(rho, T1, T2, TR, TE, exact)`, `gre_signal(rho, T1, T2s, TR, TE, alpha)`, `ir_signal(rho, T1, TR, TI, TE, T2, magnitude)`, `ernst_angle(TR, T1, deg)`, `steady_state_mz(TR, T1, alpha, n_pulses, M0, Mz_init)`, `steady_state_analytic(TR, T1, alpha, M0)`, `contrast(S1, S2)`, `cnr(S1, S2, sigma)`, `t1w_image(maps, TR, TE, alpha)` | M22–M27, M35, M36 |
| `phantom` | `ELLIPSES`, `LABEL_TISSUE`, `TISSUES`, `shepp_logan_labels(N)`, `tissue_maps(N)→dict(T1, T2, rho, labels)`, `object_mask(N)` | M27 |
| `noise` | `complex_gaussian(shape, sigma, rng)`, `average(s_clean, sigma, nex, rng)`, `snr_vs_nex(nex, snr1)`, `snr_scaling(voxel_volume, nex, bw, N_pe)`, `rician_pdf(x, nu, sigma)`, `rayleigh_mean(sigma)` | M28 |
| `recon` | `synthetic_raw(N, n_coils, sigma, rng, dc, correlation, image, TR, TE)→(raw, gerçek değerler)`, `pipeline(raw, steps, return_all)`, `DEFAULT_STEPS` (`dc`, `phase`, `prewhiten`, `combine='sos'`, `intensity`), `coil_sensitivities(N, n_coils, …)`, `corner_mask(N, frac)`, `estimate_dc(raw, mask)`, `estimate_noise_cov(raw, mask)`, `prewhiten(raw, psi)`, `combine_coils(imgs, method='sos' / 'sum' / 'coil0')`, `intensity_correction(img, sigma_frac, eps)` | M30, M37 |

`pipeline` ham `(C, N, N)` k‑uzayından `(N, N)` büyüklük görüntüsü verir; `return_all=True` ile `(büyüklük, ara sonuçlar sözlüğü)` döner.
Adımların sırası ve gerekçesi M37'de anlatılır.

## Defterler

Her site modülünün bir defteri vardır (`notebooks/mXX-*.ipynb`). İlk hücredeki "**Sitedeki karşılığı:**" satırı modül sayfasına ve
adım aralığına bağlanır; bölüm başlıklarındaki numaralar sitedeki adım numaralarıdır (başka modüldeki bir adım `Mxx/NNN` biçiminde yazılır).
Bütün defterleri çalıştırıp çıktılarını yenilemek için: `python tools/run_notebooks.py`.

## Hızlı örnek

```python
import numpy as np
from mrlab import bloch, constants
t, M = bloch.simulate([1, 0, 0], [0, 0, 1e-6], T1=0.5, T2=0.1, M0=1, t_end=0.02, dt=1e-5)
faz = np.unwrap(np.angle(M[:, 0] + 1j * M[:, 1]))     # ≈ −γ B0 t  (son değer ≈ −5.35 rad)
```
