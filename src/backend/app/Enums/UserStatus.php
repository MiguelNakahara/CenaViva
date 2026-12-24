<?php

namespace App\Enums;

enum UserStatus : string
{
    case ACTIVE = "active";
    case REVIEW = 'review';
    case SUSPENDED = "suspended";
}
