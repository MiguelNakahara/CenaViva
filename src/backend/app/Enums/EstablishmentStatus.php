<?php

namespace App\Enums;

enum EstablishmentStatus: string
{
    case ACTIVE = "active";
    case REVIEW = 'review';
    case SUSPENDED = "suspended";
}
