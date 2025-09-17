(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-AMOUNT u101)
(define-constant ERR-INVALID-RATE u102)
(define-constant ERR-INVALID-DURATION u103)
(define-constant ERR-OFFER-ALREADY-EXISTS u104)
(define-constant ERR-OFFER-NOT-FOUND u105)
(define-constant ERR-REQUEST-NOT-FOUND u106)
(define-constant ERR-MISMATCHED-OFFER u107)
(define-constant ERR-INSUFFICIENT-COLLATERAL u108)
(define-constant ERR-LOAN-ALREADY-ACCEPTED u109)
(define-constant ERR-CANCEL-FAILED u110)
(define-constant ERR-MAX-OFFERS-EXCEEDED u111)

(define-data-var next-offer-id uint u0)
(define-data-var next-request-id uint u0)
(define-data-var max-offers uint u500)
(define-data-var min-loan-amount uint u1000000)
(define-data-var max-duration uint u52560)

(define-map lender-offers
  { offer-id: uint, lender: principal }
  { amount: uint, rate: uint, duration: uint, active: bool, loan-id: (optional uint) }
)

(define-map borrower-requests
  { request-id: uint, borrower: principal }
  { amount: uint, max-rate: uint, collateral: uint, active: bool, loan-id: (optional uint) }
)

(define-map loans
  uint
  { offer-id: uint, request-id: uint, lender: principal, borrower: principal, amount: uint, rate: uint, duration: uint, start-block: uint, status: (string-ascii 20) }
)

(define-read-only (get-lender-offer (offer-id uint) (lender principal))
  (map-get? lender-offers { offer-id: offer-id, lender: lender })
)

(define-read-only (get-borrower-request (request-id uint) (borrower principal))
  (map-get? borrower-requests { request-id: request-id, borrower: borrower })
)

(define-read-only (get-loan-details (loan-id uint))
  (map-get? loans loan-id)
)

(define-private (validate-amount (amount uint))
  (if (>= amount (var-get min-loan-amount)) (ok true) (err ERR-INVALID-AMOUNT))
)

(define-private (validate-rate (rate uint))
  (if (and (<= rate u1000) (>= rate u10)) (ok true) (err ERR-INVALID-RATE))
)

(define-private (validate-duration (duration uint))
  (if (<= duration (var-get max-duration)) (ok true) (err ERR-INVALID-DURATION))
)

(define-public (create-lender-offer (amount uint) (rate uint) (duration uint))
  (let ((offer-id (var-get next-offer-id)))
    (try! (validate-amount amount))
    (try! (validate-rate rate))
    (try! (validate-duration duration))
    (asserts! (< offer-id (var-get max-offers)) (err ERR-MAX-OFFERS-EXCEEDED))
    (asserts! (is-none (map-get? lender-offers { offer-id: offer-id, lender: tx-sender })) (err ERR-OFFER-ALREADY-EXISTS))
    (map-set lender-offers { offer-id: offer-id, lender: tx-sender }
      { amount: amount, rate: rate, duration: duration, active: true, loan-id: none })
    (var-set next-offer-id (+ offer-id u1))
    (print { event: "offer-created", id: offer-id })
    (ok offer-id)
  )
)

(define-public (create-borrower-request (amount uint) (max-rate uint) (collateral uint))
  (let ((request-id (var-get next-request-id)))
    (try! (validate-amount amount))
    (try! (validate-rate max-rate))
    (asserts! (>= collateral (* amount u150)) (err ERR-INSUFFFICIENT-COLLATERAL))
    (asserts! (is-none (map-get? borrower-requests { request-id: request-id, borrower: tx-sender })) (err ERR-OFFER-ALREADY-EXISTS))
    (map-set borrower-requests { request-id: request-id, borrower: tx-sender }
      { amount: amount, max-rate: max-rate, collateral: collateral, active: true, loan-id: none })
    (var-set next-request-id (+ request-id u1))
    (print { event: "request-created", id: request-id })
    (ok request-id)
  )
)

(define-public (accept-offer (offer-id uint) (request-id uint))
  (let (
    (offer (unwrap! (map-get? lender-offers { offer-id: offer-id, lender: tx-sender }) (err ERR-OFFER-NOT-FOUND)))
    (request (unwrap! (map-get? borrower-requests { request-id: request-id, borrower: tx-sender }) (err ERR-REQUEST-NOT-FOUND)))
    (loan-id (var-get next-offer-id))
  )
    (asserts! (get active offer) (err ERR-OFFER-NOT-FOUND))
    (asserts! (get active request) (err ERR-REQUEST-NOT-FOUND))
    (asserts! (<= (get rate offer) (get max-rate request)) (err ERR-MISMATCHED-OFFER))
    (asserts! (is-none (get loan-id offer)) (err ERR-LOAN-ALREADY-ACCEPTED))
    (asserts! (is-none (get loan-id request)) (err ERR-LOAN-ALREADY-ACCEPTED))
    (map-set lender-offers { offer-id: offer-id, lender: (get lender offer) }
      { amount: (get amount offer), rate: (get rate offer), duration: (get duration offer), active: false, loan-id: (some loan-id) })
    (map-set borrower-requests { request-id: request-id, borrower: (get borrower request) }
      { amount: (get amount request), max-rate: (get max-rate request), collateral: (get collateral request), active: false, loan-id: (some loan-id) })
    (map-set loans loan-id
      { offer-id: offer-id, request-id: request-id, lender: (get lender offer), borrower: (get borrower request), amount: (get amount offer), rate: (get rate offer), duration: (get duration offer), start-block: block-height, status: "active" })
    (print { event: "loan-accepted", id: loan-id })
    (ok loan-id)
  )
)

(define-public (cancel-offer (offer-id uint))
  (let ((offer (map-get? lender-offers { offer-id: offer-id, lender: tx-sender })))
    (match offer
      o
        (if (get active o)
          (begin
            (map-set lender-offers { offer-id: offer-id, lender: tx-sender }
              (merge o { active: false }))
            (print { event: "offer-cancelled", id: offer-id })
            (ok true)
          )
          (err ERR-CANCEL-FAILED)
        )
      (err ERR-OFFER-NOT-FOUND)
    )
  )
)

(define-public (cancel-request (request-id uint))
  (let ((request (map-get? borrower-requests { request-id: request-id, borrower: tx-sender })))
    (match request
      r
        (if (get active r)
          (begin
            (map-set borrower-requests { request-id: request-id, borrower: tx-sender }
              (merge r { active: false }))
            (print { event: "request-cancelled", id: request-id })
            (ok true)
          )
          (err ERR-CANCEL-FAILED)
        )
      (err ERR-REQUEST-NOT-FOUND)
    )
  )
)