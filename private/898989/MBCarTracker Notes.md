# FRI JULY 15 2022

## Vehicle tracking app

### Data Models

- vehicle
    - make, model, year, etc
    - fuel type
    - mileage
    - [refill]  *1-to-many*
    - [maintenance] *1-to-many*
- refill *1-to-1 to vehicle*
    - price/gal
    - gal
    - fuel type
    - total cost { price/gal * gal }
- repair *1-to-1 to vehicle*
    - notes
    - cost
    - quote / actual
    - repeat schedule

## Features
- Track base info about vehicle
- Log fuel refills
    - total cost  $
    - $/gal
    - timestamp
    - location?
- Log maintenance
    - total cost $
    - description
    - timestamp
    - location?
    - quoted vs. completed
- Recurring maintenance scheduling
    - notifications
    - calendar integration

## Tabs
1. **Dashboard** - overview of all vehicles, milage, info, etc.
2. **Fuel** - overview of fillups.
3. **Repairs** - overview of repairs.

